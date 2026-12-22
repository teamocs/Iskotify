-- 081_plan_expiry.sql
--
-- Full Access is now sold for a number of months (4, 8 or 12), not for good.
--
-- entitlements.expires_at: when access ends. NULL = no end date, so every grant made
--   before this migration (grandfather, admin, web, play) keeps working unchanged. Access
--   is on when premium AND revoked_at IS NULL AND (expires_at IS NULL OR expires_at > now()).
--   Nothing flips `premium` at the end date: readers must check it. Students can read the
--   column on their own row (067's policy) and can write nothing.
--
-- entitlement_purchases: one row per purchase, keyed by the provider's own id (PayMongo
--   checkout session, Play order). expires_at is always RECOMPUTED from these rows
--   (refresh_entitlement), never added to in place. That is what makes the rules safe when
--   an event arrives twice, late or out of order:
--     * each purchase starts at its payment, or at the end of the time already paid for if
--       that is later (buying while active adds; buying after the end starts afresh);
--     * a web purchase lasts its calendar months, counted in Philippine time;
--     * a Play purchase ends when the store says. Time the store already counted is not
--       counted twice (a prepaid top-up's order runs from now to the old end + the new
--       months). Without a store end date, the plan's months apply;
--     * a refunded purchase counts for nothing, as if it was never made: the others keep
--       their full length;
--     * a grant with no end date is never shortened by a purchase, refund or expiry.
--   No client access. Deleting the entitlements row (delete_user_data, account deletion)
--   deletes them; the tax record stays in payment_events.
--
-- Safe to apply before the new code: additive, and grant_entitlement / apply_play_event
-- keep their signatures and results (they grant with no end date, as today).
--
-- Staff: refund one web purchase (after refunding it in PayMongo)
--   select public.end_purchase('paymongo', 'cs_...');
--
-- Tests: supabase/tests/081_plan_access.test.sql (throwaway database only).
SET LOCAL lock_timeout = '5s';

ALTER TABLE public.entitlements ADD COLUMN IF NOT EXISTS expires_at timestamptz;

CREATE TABLE IF NOT EXISTS public.entitlement_purchases (
  id         text PRIMARY KEY, -- '<provider>:<provider's id>'
  user_id    uuid NOT NULL REFERENCES public.entitlements (user_id) ON DELETE CASCADE,
  provider   text NOT NULL CHECK (provider IN ('paymongo', 'play', 'mock')),
  plan_id    text,
  months     int CHECK (months BETWEEN 1 AND 24),
  starts_at  timestamptz NOT NULL, -- when it was paid
  expires_at timestamptz,          -- the store's end date, when it gives one
  ended_at   timestamptz,          -- the store ended it (an expiry, or an order replaced by a top-up)
  voided_at  timestamptz,          -- refunded or moved away: counts for nothing
  created_at timestamptz NOT NULL DEFAULT now(),
  -- A purchase must have a length: never an unlimited grant by accident.
  CONSTRAINT entitlement_purchases_length CHECK (months IS NOT NULL OR expires_at IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS entitlement_purchases_user_id_idx ON public.entitlement_purchases (user_id);

ALTER TABLE public.entitlement_purchases ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.entitlement_purchases FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.entitlement_purchases TO service_role;

-- Recomputes one account's end date from its purchases and returns it (NULL: no end date,
-- or nothing bought). Locks the entitlements row first, so concurrent events queue up and
-- the last one sees every purchase.
CREATE OR REPLACE FUNCTION public.refresh_entitlement(p_uid uuid)
RETURNS timestamptz
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  e          public.entitlements%ROWTYPE;
  p          public.entitlement_purchases%ROWTYPE;
  v_end      timestamptz;
  v_play_end timestamptz;
  v_until    timestamptz;
  v_from     timestamptz;
  v_web      boolean := false;
  v_active   boolean;
BEGIN
  SELECT * INTO e FROM public.entitlements WHERE user_id = p_uid FOR UPDATE;
  IF NOT FOUND OR (e.premium AND e.expires_at IS NULL) THEN
    RETURN NULL; -- no account row, or a grant with no end date
  END IF;

  FOR p IN SELECT * FROM public.entitlement_purchases
            WHERE user_id = p_uid AND voided_at IS NULL ORDER BY starts_at, id LOOP
    v_web := v_web OR p.provider <> 'play';
    IF p.expires_at IS NULL THEN
      v_end := ((GREATEST(v_end, p.starts_at) AT TIME ZONE 'Asia/Manila') + make_interval(months => p.months))
               AT TIME ZONE 'Asia/Manila';
    ELSE
      v_until := LEAST(p.expires_at, p.ended_at);
      v_from := GREATEST(p.starts_at, v_play_end);
      IF v_until > v_from THEN
        v_end := GREATEST(v_end, p.starts_at) + (v_until - v_from);
        v_play_end := v_until;
      END IF;
    END IF;
  END LOOP;

  v_active := COALESCE(v_end > now(), false);
  UPDATE public.entitlements SET
    premium    = v_active,
    source     = CASE WHEN v_end IS NULL THEN e.source WHEN v_web THEN 'web' ELSE 'play' END,
    expires_at = v_end,
    granted_at = CASE WHEN v_active AND NOT (e.premium AND e.expires_at > now()) THEN now() ELSE e.granted_at END,
    revoked_at = CASE WHEN v_active THEN NULL ELSE COALESCE(e.revoked_at, now()) END,
    updated_at = now()
  WHERE user_id = p_uid;
  RETURN v_end;
END;
$$;

-- Records a purchase once and returns the account's new end date (NULL: it has no end date).
-- The same purchase again changes nothing, except that a later store end date (an extension)
-- is taken. It stays with the account that holds it, even if that is no longer p_uid.
CREATE OR REPLACE FUNCTION public.apply_purchase(
  p_uid uuid, p_provider text, p_ref text, p_plan text, p_months int,
  p_starts_at timestamptz, p_expires_at timestamptz DEFAULT NULL)
RETURNS timestamptz
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_starts timestamptz := LEAST(COALESCE(p_starts_at, now()), now());
  v_moved  timestamptz;
  v_owner  uuid;
BEGIN
  IF p_uid IS NULL OR COALESCE(p_ref, '') = '' THEN
    RAISE EXCEPTION 'p_uid and p_ref are required' USING ERRCODE = '22004';
  END IF;

  INSERT INTO public.entitlements (user_id, premium, source)
  VALUES (p_uid, false, CASE WHEN p_provider = 'play' THEN 'play' ELSE 'web' END)
  ON CONFLICT (user_id) DO NOTHING;
  SELECT play_event_at INTO v_moved FROM public.entitlements WHERE user_id = p_uid FOR UPDATE;

  INSERT INTO public.entitlement_purchases AS p
    (id, user_id, provider, plan_id, months, starts_at, expires_at, voided_at)
  VALUES (p_provider || ':' || p_ref, p_uid, p_provider, p_plan, p_months, v_starts, p_expires_at,
          -- play_event_at: this account's Play purchases up to then were moved or refunded (075).
          CASE WHEN p_provider = 'play' AND v_starts < v_moved THEN now() END)
  ON CONFLICT (id) DO UPDATE SET
    plan_id    = COALESCE(p.plan_id, EXCLUDED.plan_id),
    months     = COALESCE(p.months, EXCLUDED.months),
    expires_at = GREATEST(p.expires_at, EXCLUDED.expires_at)
  RETURNING p.user_id INTO v_owner;

  RETURN public.refresh_entitlement(v_owner);
END;
$$;

-- Ends one purchase and returns the account's new end date. p_refund: it counts for nothing
-- from now on; otherwise it stopped at p_at (a store expiry). A Play order we have not seen
-- yet (p_uid given) is remembered, so its late purchase event cannot grant. An unknown
-- purchase without p_uid (staff) is an error.
CREATE OR REPLACE FUNCTION public.end_purchase(
  p_provider text, p_ref text, p_refund boolean DEFAULT true, p_at timestamptz DEFAULT now(),
  p_uid uuid DEFAULT NULL, p_starts_at timestamptz DEFAULT NULL)
RETURNS timestamptz
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_at    timestamptz := COALESCE(p_at, now());
  v_owner uuid;
BEGIN
  UPDATE public.entitlement_purchases SET
    voided_at = CASE WHEN p_refund THEN COALESCE(voided_at, now()) ELSE voided_at END,
    ended_at  = CASE WHEN p_refund THEN ended_at ELSE LEAST(ended_at, v_at) END
  WHERE id = p_provider || ':' || p_ref
  RETURNING user_id INTO v_owner;

  IF v_owner IS NULL THEN
    IF p_uid IS NULL THEN
      RAISE EXCEPTION 'no purchase %:%', p_provider, p_ref USING ERRCODE = 'P0002';
    END IF;
    INSERT INTO public.entitlements (user_id, premium, source) VALUES (p_uid, false, 'play')
    ON CONFLICT (user_id) DO NOTHING;
    -- Granted by the code before 081, which kept no purchase row: 075's rules apply.
    IF EXISTS (SELECT 1 FROM public.entitlements
                WHERE user_id = p_uid AND premium AND source = 'play' AND expires_at IS NULL) THEN
      PERFORM public.apply_play_event(p_uid, false, v_at);
    END IF;
    INSERT INTO public.entitlement_purchases AS p (id, user_id, provider, starts_at, expires_at, ended_at, voided_at)
    VALUES (p_provider || ':' || p_ref, p_uid, p_provider, LEAST(COALESCE(p_starts_at, v_at), now()), v_at, v_at,
            CASE WHEN p_refund THEN now() END)
    ON CONFLICT (id) DO UPDATE SET
      voided_at = COALESCE(p.voided_at, EXCLUDED.voided_at),
      ended_at  = LEAST(p.ended_at, EXCLUDED.ended_at)
    RETURNING p.user_id INTO v_owner;
  END IF;

  RETURN public.refresh_entitlement(v_owner);
END;
$$;

-- RevenueCat moved Play purchases between accounts. The event names no purchase, so every
-- Play purchase the senders made up to p_at moves, with its end date. p_to NULL: they moved
-- to an account that is not ours. Returns how many moved; 0 means we knew of none and
-- nothing was granted (look at it by hand).
CREATE OR REPLACE FUNCTION public.transfer_play_purchases(p_from uuid[], p_to uuid, p_at timestamptz)
RETURNS int
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_from uuid[] := array_remove(COALESCE(p_from, '{}'), p_to);
  v_at   timestamptz := LEAST(COALESCE(p_at, now()), now());
  v_old  boolean;
  v_n    int;
  v_uid  uuid;
BEGIN
  INSERT INTO public.entitlements (user_id, premium, source)
  SELECT DISTINCT u, false, 'play' FROM unnest(v_from || p_to) u WHERE u IS NOT NULL ORDER BY u
  ON CONFLICT (user_id) DO NOTHING;
  -- Lock in one order, so two transfers cannot deadlock.
  PERFORM 1 FROM public.entitlements WHERE user_id = ANY (v_from || p_to) ORDER BY user_id FOR UPDATE;

  -- A Play grant made by the code before 081 (no purchase row, no end date) moves as it did.
  SELECT EXISTS (SELECT 1 FROM public.entitlements
                  WHERE user_id = ANY (v_from) AND premium AND source = 'play' AND expires_at IS NULL
                    AND NOT COALESCE(play_event_at > v_at, false)) INTO v_old;

  UPDATE public.entitlement_purchases SET
    user_id   = COALESCE(p_to, user_id),
    voided_at = CASE WHEN p_to IS NULL THEN now() END
  WHERE user_id = ANY (v_from) AND provider = 'play' AND voided_at IS NULL AND starts_at <= v_at;
  GET DIAGNOSTICS v_n = ROW_COUNT;

  IF v_old THEN
    FOREACH v_uid IN ARRAY v_from LOOP PERFORM public.apply_play_event(v_uid, false, v_at); END LOOP;
    IF p_to IS NOT NULL THEN PERFORM public.apply_play_event(p_to, true, v_at); END IF;
    v_n := v_n + 1;
  ELSE
    UPDATE public.entitlements SET play_event_at = GREATEST(play_event_at, v_at) WHERE user_id = ANY (v_from);
  END IF;

  FOREACH v_uid IN ARRAY v_from LOOP PERFORM public.refresh_entitlement(v_uid); END LOOP;
  PERFORM public.refresh_entitlement(p_to);
  RETURN v_n;
END;
$$;

-- 067's function. Changed: a grant has no end date, even on top of a plan; and "active"
-- respects the end date.
CREATE OR REPLACE FUNCTION public.grant_entitlement(p_uid uuid, p_source text)
RETURNS boolean
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_rows int;
BEGIN
  IF p_uid IS NULL THEN
    RAISE EXCEPTION 'p_uid is required' USING ERRCODE = '22004';
  END IF;
  IF p_source IS NULL OR p_source NOT IN ('play', 'web', 'grandfather', 'admin') THEN
    RAISE EXCEPTION 'invalid source %', p_source USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.entitlements AS e (user_id, premium, source, granted_at, revoked_at, updated_at)
  VALUES (p_uid, true, p_source, now(), NULL, now())
  ON CONFLICT (user_id) DO UPDATE SET
    premium    = true,
    source     = EXCLUDED.source,
    granted_at = CASE WHEN e.premium THEN COALESCE(e.granted_at, EXCLUDED.granted_at) ELSE EXCLUDED.granted_at END,
    revoked_at = NULL,
    expires_at = NULL,
    updated_at = now()
  WHERE NOT (e.premium AND EXCLUDED.source = 'play' AND e.source <> 'play'
             AND COALESCE(e.expires_at > now(), true));

  GET DIAGNOSTICS v_rows = ROW_COUNT;
  RETURN v_rows > 0;
END;
$$;

-- 075's function, with the same two changes.
CREATE OR REPLACE FUNCTION public.apply_play_event(p_uid uuid, p_premium boolean, p_event_at timestamptz)
RETURNS boolean
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_rows int;
BEGIN
  IF p_uid IS NULL OR p_premium IS NULL THEN
    RAISE EXCEPTION 'p_uid and p_premium are required' USING ERRCODE = '22004';
  END IF;

  -- An active grant from elsewhere is kept as it is.
  INSERT INTO public.entitlements AS e (user_id, premium, source, granted_at, revoked_at, updated_at, play_event_at)
  VALUES (p_uid, p_premium, 'play',
          CASE WHEN p_premium THEN now() END,
          CASE WHEN p_premium THEN NULL ELSE now() END,
          now(), COALESCE(p_event_at, now()))
  ON CONFLICT (user_id) DO UPDATE SET
    premium    = CASE WHEN e.premium AND e.source <> 'play' AND COALESCE(e.expires_at > now(), true) THEN true
                      ELSE EXCLUDED.premium END,
    source     = CASE WHEN EXCLUDED.premium AND NOT (e.premium AND e.source <> 'play' AND COALESCE(e.expires_at > now(), true)) THEN 'play'
                      ELSE e.source END,
    expires_at = CASE WHEN EXCLUDED.premium AND NOT (e.premium AND e.source <> 'play' AND COALESCE(e.expires_at > now(), true)) THEN NULL
                      ELSE e.expires_at END,
    granted_at = CASE WHEN EXCLUDED.premium AND NOT e.premium THEN now()
                      WHEN EXCLUDED.premium THEN COALESCE(e.granted_at, now())
                      ELSE e.granted_at END,
    revoked_at = CASE WHEN e.premium AND e.source <> 'play' AND COALESCE(e.expires_at > now(), true) THEN e.revoked_at
                      WHEN EXCLUDED.premium THEN NULL
                      WHEN e.premium THEN now()
                      ELSE e.revoked_at END,
    updated_at = now(),
    play_event_at = EXCLUDED.play_event_at
  WHERE NOT COALESCE(e.play_event_at > EXCLUDED.play_event_at, false);

  GET DIAGNOSTICS v_rows = ROW_COUNT;
  RETURN v_rows > 0;
EXCEPTION WHEN foreign_key_violation THEN
  -- A transfer can name a sender whose account is gone: nothing to revoke.
  IF p_premium THEN RAISE; END IF;
  RETURN false;
END;
$$;

REVOKE ALL ON FUNCTION public.refresh_entitlement(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.refresh_entitlement(uuid) TO service_role;
REVOKE ALL ON FUNCTION public.apply_purchase(uuid, text, text, text, int, timestamptz, timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.apply_purchase(uuid, text, text, text, int, timestamptz, timestamptz) TO service_role;
REVOKE ALL ON FUNCTION public.end_purchase(text, text, boolean, timestamptz, uuid, timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.end_purchase(text, text, boolean, timestamptz, uuid, timestamptz) TO service_role;
REVOKE ALL ON FUNCTION public.transfer_play_purchases(uuid[], uuid, timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.transfer_play_purchases(uuid[], uuid, timestamptz) TO service_role;
REVOKE ALL ON FUNCTION public.grant_entitlement(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.grant_entitlement(uuid, text) TO service_role;
REVOKE ALL ON FUNCTION public.apply_play_event(uuid, boolean, timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.apply_play_event(uuid, boolean, timestamptz) TO service_role;
