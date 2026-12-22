-- Behaviour tests for migration 081 (prepaid plans). Run on a THROWAWAY database that
-- has 067, 071 (processed_at), 075, 078 and 081 applied; everything is rolled back at the
-- end. Any broken rule stops the script with an error; the last line prints 'ok'.
--   psql "$LOCAL_DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/081_plan_access.test.sql
-- Never point this at production.
BEGIN;

CREATE FUNCTION pg_temp.u(n int) RETURNS uuid LANGUAGE sql AS
  $$ SELECT ('00000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;
INSERT INTO auth.users (id) SELECT pg_temp.u(n) FROM generate_series(1, 40) n;

CREATE FUNCTION pg_temp.eq(p_what text, p_got anyelement, p_want anyelement) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  IF p_got IS DISTINCT FROM p_want THEN RAISE EXCEPTION '%: got %, want %', p_what, p_got, p_want; END IF;
END $$;
-- now() is fixed inside this transaction, so "n months from now" can be compared exactly.
CREATE FUNCTION pg_temp.ph(p_from timestamptz, p_months int) RETURNS timestamptz LANGUAGE sql AS
  $$ SELECT ((p_from AT TIME ZONE 'Asia/Manila') + make_interval(months => p_months)) AT TIME ZONE 'Asia/Manila' $$;
CREATE FUNCTION pg_temp.active(p_uid uuid) RETURNS boolean LANGUAGE sql AS
  $$ SELECT COALESCE((SELECT premium AND revoked_at IS NULL AND (expires_at IS NULL OR expires_at > now())
                      FROM public.entitlements WHERE user_id = p_uid), false) $$;
CREATE FUNCTION pg_temp.ends(p_uid uuid) RETURNS timestamptz LANGUAGE sql AS
  $$ SELECT expires_at FROM public.entitlements WHERE user_id = p_uid $$;

-- ── Web plans ────────────────────────────────────────────────────────────────
DO $$
DECLARE a uuid := pg_temp.u(1); b uuid := pg_temp.u(2); c uuid := pg_temp.u(3); r timestamptz;
BEGIN
  r := public.apply_purchase(a, 'paymongo', 'cs_a1', '4m', 4, now());
  PERFORM pg_temp.eq('first purchase starts at the payment', r, pg_temp.ph(now(), 4));
  PERFORM pg_temp.eq('first purchase is active', pg_temp.active(a), true);
  PERFORM pg_temp.eq('source is web', (SELECT source FROM public.entitlements WHERE user_id = a), 'web');

  r := public.apply_purchase(a, 'paymongo', 'cs_a1', '4m', 4, now());
  PERFORM pg_temp.eq('the same purchase twice counts once', r, pg_temp.ph(now(), 4));

  r := public.apply_purchase(a, 'paymongo', 'cs_a2', '12m', 12, now());
  PERFORM pg_temp.eq('buying while active adds the months', r, pg_temp.ph(pg_temp.ph(now(), 4), 12));

  -- Bought 6 months ago for 4 months: ended. Buying again starts from the new payment.
  r := public.apply_purchase(b, 'paymongo', 'cs_b1', '4m', 4, now() - interval '6 months');
  PERFORM pg_temp.eq('a plan whose time has passed is not active', pg_temp.active(b), false);
  PERFORM pg_temp.eq('and its end date is kept for the renewal screen', r, pg_temp.ph(now() - interval '6 months', 4));
  r := public.apply_purchase(b, 'paymongo', 'cs_b2', '8m', 8, now());
  PERFORM pg_temp.eq('buying after the end starts from the payment', r, pg_temp.ph(now(), 8));
  PERFORM pg_temp.eq('active again', pg_temp.active(b), true);

  -- Webhooks arriving in the wrong order give the same end date.
  PERFORM public.apply_purchase(c, 'paymongo', 'cs_c2', '12m', 12, now() - interval '1 month');
  r := public.apply_purchase(c, 'paymongo', 'cs_c1', '4m', 4, now() - interval '2 months');
  PERFORM pg_temp.eq('arrival order does not matter', r, pg_temp.ph(pg_temp.ph(now() - interval '2 months', 4), 12));

  -- A payment time in the future (a bad clock) counts as now.
  r := public.apply_purchase(pg_temp.u(4), 'paymongo', 'cs_d', '4m', 4, now() + interval '1 year');
  PERFORM pg_temp.eq('a future payment time is clamped', r, pg_temp.ph(now(), 4));

  -- Calendar months are Philippine ones: 1 Dec 2:00 in Manila is still 30 Nov in UTC.
  r := public.apply_purchase(pg_temp.u(5), 'paymongo', 'cs_e', '4m', 4, '2025-11-30 18:00+00');
  PERFORM pg_temp.eq('Manila calendar months', r, '2026-03-31 18:00+00'::timestamptz);
  r := public.apply_purchase(pg_temp.u(6), 'paymongo', 'cs_f', '4m', 4, '2025-10-31 04:00+00');
  PERFORM pg_temp.eq('a short month ends on its last day', r, '2026-02-28 04:00+00'::timestamptz);
END $$;

-- ── Web refunds ──────────────────────────────────────────────────────────────
DO $$
DECLARE a uuid := pg_temp.u(10); r timestamptz;
BEGIN
  PERFORM public.apply_purchase(a, 'paymongo', 'cs_r1', '4m', 4, now() - interval '1 month');
  PERFORM public.apply_purchase(a, 'paymongo', 'cs_r2', '8m', 8, now());
  r := public.end_purchase('paymongo', 'cs_r1');
  PERFORM pg_temp.eq('refunding the first of two keeps all of the second', r, pg_temp.ph(now(), 8));
  PERFORM public.end_purchase('paymongo', 'cs_r1');
  PERFORM pg_temp.eq('refunding twice changes nothing', pg_temp.ends(a), pg_temp.ph(now(), 8));
  PERFORM public.apply_purchase(a, 'paymongo', 'cs_r1', '4m', 4, now() - interval '1 month');
  PERFORM pg_temp.eq('a replayed refunded purchase does not come back', pg_temp.ends(a), pg_temp.ph(now(), 8));
  PERFORM public.end_purchase('paymongo', 'cs_r2');
  PERFORM pg_temp.eq('refunding both ends access', pg_temp.active(a), false);
  PERFORM pg_temp.eq('and stamps revoked_at', (SELECT revoked_at IS NOT NULL AND NOT premium FROM public.entitlements WHERE user_id = a), true);
  BEGIN
    PERFORM public.end_purchase('paymongo', 'cs_typo');
    RAISE EXCEPTION 'an unknown web purchase must be refused';
  EXCEPTION WHEN no_data_found THEN NULL;
  END;
END $$;

-- ── Grants with no end date are never shortened ──────────────────────────────
DO $$
DECLARE s text; a uuid; i int := 11;
BEGIN
  FOREACH s IN ARRAY ARRAY['grandfather', 'admin', 'web', 'play'] LOOP
    a := pg_temp.u(i); i := i + 1;
    PERFORM public.grant_entitlement(a, s);
    PERFORM pg_temp.eq(s || ' has no end date', pg_temp.ends(a), NULL::timestamptz);
    PERFORM public.apply_purchase(a, 'paymongo', 'cs_n' || i, '4m', 4, now());
    PERFORM pg_temp.eq(s || ' is not shortened by a purchase', pg_temp.ends(a), NULL::timestamptz);
    PERFORM public.apply_purchase(a, 'play', 'GPA.n' || i, '4m', 4, now(), now() + interval '4 months');
    PERFORM public.end_purchase('paymongo', 'cs_n' || i);
    PERFORM pg_temp.eq(s || ' source is kept', (SELECT source FROM public.entitlements WHERE user_id = a), s);
    PERFORM pg_temp.eq(s || ' stays active', pg_temp.active(a) AND pg_temp.ends(a) IS NULL, true);
  END LOOP;
  -- Staff grant on top of a plan, then removed: the paid months are still there.
  a := pg_temp.u(15);
  PERFORM public.apply_purchase(a, 'paymongo', 'cs_g', '4m', 4, now());
  PERFORM public.grant_entitlement(a, 'admin');
  PERFORM pg_temp.eq('an admin grant removes the end date', pg_temp.ends(a), NULL::timestamptz);
  UPDATE public.entitlements SET premium = false, revoked_at = now() WHERE user_id = a;
  PERFORM public.refresh_entitlement(a);
  PERFORM pg_temp.eq('paid months return when the admin grant is removed', pg_temp.ends(a), pg_temp.ph(now(), 4));
  PERFORM pg_temp.eq('and access is on', pg_temp.active(a), true);
END $$;

-- ── Google Play ──────────────────────────────────────────────────────────────
DO $$
DECLARE a uuid := pg_temp.u(20); b uuid := pg_temp.u(21); c uuid := pg_temp.u(22); d uuid := pg_temp.u(23); r timestamptz;
  e1 timestamptz := now() + interval '3 months'; e2 timestamptz := now() + interval '7 months';
BEGIN
  r := public.apply_purchase(a, 'play', 'GPA.1', '4m', 4, now() - interval '1 month', e1);
  PERFORM pg_temp.eq('Play uses the store end date', r, e1);
  PERFORM pg_temp.eq('source is play', (SELECT source FROM public.entitlements WHERE user_id = a), 'play');
  -- A prepaid top-up: a new order ending at the old end + the new months, and the old order "expires" now.
  r := public.apply_purchase(a, 'play', 'GPA.2', '4m', 4, now(), e2);
  PERFORM pg_temp.eq('a top-up uses the new end date', r, e2);
  r := public.end_purchase('play', 'GPA.1', false, now(), a, now() - interval '1 month');
  PERFORM pg_temp.eq('the replaced order expiring does not end access', r, e2);
  PERFORM public.apply_purchase(a, 'play', 'GPA.1', '4m', 4, now() - interval '1 month', e1);
  PERFORM pg_temp.eq('nor does a late copy of it', pg_temp.ends(a), e2);
  r := public.end_purchase('play', 'GPA.2', true, now(), a);
  PERFORM pg_temp.eq('refunding the only live order ends access', pg_temp.active(a), false);

  -- The expiry arrives before its own purchase.
  PERFORM public.end_purchase('play', 'GPA.3', false, now() - interval '1 day', b, now() - interval '4 months');
  PERFORM pg_temp.eq('an unknown expiry grants nothing', pg_temp.active(b), false);
  PERFORM public.apply_purchase(b, 'play', 'GPA.3', '4m', 4, now() - interval '4 months', now() + interval '1 day');
  PERFORM pg_temp.eq('the late purchase stays ended', pg_temp.active(b), false);
  -- The refund arrives before its own purchase.
  PERFORM public.end_purchase('play', 'GPA.4', true, now(), b, now() - interval '1 hour');
  PERFORM public.apply_purchase(b, 'play', 'GPA.4', '4m', 4, now() - interval '1 hour', e1);
  PERFORM pg_temp.eq('a late refunded purchase grants nothing', pg_temp.active(b), false);
  r := public.apply_purchase(b, 'play', 'GPA.5', '4m', 4, now(), e1);
  PERFORM pg_temp.eq('buying again after a refund grants', r, e1);

  -- Web on top of Play: months are added after the Play end; the Play expiry leaves them alone.
  PERFORM public.apply_purchase(c, 'play', 'GPA.6', '4m', 4, now() - interval '1 month', e1);
  r := public.apply_purchase(c, 'paymongo', 'cs_p', '4m', 4, now());
  PERFORM pg_temp.eq('web adds to the Play end', r, pg_temp.ph(e1, 4));
  r := public.end_purchase('play', 'GPA.6', false, e1, c);
  PERFORM pg_temp.eq('the Play end does not touch the web months', r, pg_temp.ph(e1, 4));
  r := public.end_purchase('play', 'GPA.6', true, now(), c);
  PERFORM pg_temp.eq('a Play refund leaves the web months, from their payment', r, pg_temp.ph(now(), 4));

  -- Play on top of web: the store runs its own clock, but the student loses no paid time.
  PERFORM public.apply_purchase(d, 'paymongo', 'cs_q', '4m', 4, now() - interval '1 minute');
  r := public.apply_purchase(d, 'play', 'GPA.7', '4m', 4, now(), now() + interval '120 days');
  PERFORM pg_temp.eq('Play time is added after the web end', r, pg_temp.ph(now() - interval '1 minute', 4) + interval '120 days');

  -- A one-time product has no store end date: the plan's months apply.
  r := public.apply_purchase(pg_temp.u(24), 'play', 'GPA.8', '8m', 8, now());
  PERFORM pg_temp.eq('no store end date: calendar months', r, pg_temp.ph(now(), 8));
  -- An extension of the same order moves its end; an older copy never moves it back.
  PERFORM public.apply_purchase(pg_temp.u(25), 'play', 'GPA.9', '4m', 4, now(), e1);
  PERFORM public.apply_purchase(pg_temp.u(25), 'play', 'GPA.9', '4m', 4, now(), e1 + interval '1 day');
  r := public.apply_purchase(pg_temp.u(25), 'play', 'GPA.9', '4m', 4, now(), e1);
  PERFORM pg_temp.eq('an extension sticks', r, e1 + interval '1 day');
  -- Neither months nor an end date: refused, never an unlimited grant.
  BEGIN
    PERFORM public.apply_purchase(pg_temp.u(25), 'play', 'GPA.10', NULL, NULL, now());
    RAISE EXCEPTION 'a purchase with no length must be refused';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
END $$;

-- ── TRANSFER ─────────────────────────────────────────────────────────────────
DO $$
DECLARE a uuid := pg_temp.u(30); b uuid := pg_temp.u(31); c uuid := pg_temp.u(32); d uuid := pg_temp.u(33); n int;
  e1 timestamptz := now() + interval '3 months';
BEGIN
  PERFORM public.apply_purchase(a, 'play', 'GPA.t1', '4m', 4, now() - interval '1 month', e1);
  PERFORM public.apply_purchase(a, 'paymongo', 'cs_t', '4m', 4, now() - interval '1 day');
  n := public.transfer_play_purchases(ARRAY[a], b, now());
  PERFORM pg_temp.eq('one purchase moved', n, 1);
  PERFORM pg_temp.eq('the receiver gets the same end date', pg_temp.ends(b), e1);
  PERFORM pg_temp.eq('the sender keeps only what was bought on the web', pg_temp.ends(a), pg_temp.ph(now() - interval '1 day', 4));
  PERFORM public.transfer_play_purchases(ARRAY[a], b, now());
  PERFORM pg_temp.eq('a replayed transfer changes nothing', pg_temp.ends(b), e1);
  -- A refund still names the order, whoever holds it now.
  PERFORM public.end_purchase('play', 'GPA.t1', true, now(), a);
  PERFORM pg_temp.eq('a refund after a transfer ends the receiver', pg_temp.active(b), false);
  PERFORM pg_temp.eq('and leaves the sender alone', pg_temp.active(a), true);

  -- A purchase that reaches us after it was transferred away grants the sender nothing.
  PERFORM public.transfer_play_purchases(ARRAY[c], d, now());
  PERFORM pg_temp.eq('nothing known to move grants nothing', pg_temp.active(d), false);
  PERFORM public.apply_purchase(c, 'play', 'GPA.t2', '4m', 4, now() - interval '1 hour', e1);
  PERFORM pg_temp.eq('a purchase older than the transfer is stale', pg_temp.active(c), false);

  -- To nobody (an anonymous id): the sender still loses it.
  PERFORM public.apply_purchase(pg_temp.u(34), 'play', 'GPA.t3', '4m', 4, now() - interval '1 hour', e1);
  PERFORM public.transfer_play_purchases(ARRAY[pg_temp.u(34)], NULL, now());
  PERFORM pg_temp.eq('a transfer to nobody ends the sender', pg_temp.active(pg_temp.u(34)), false);

  -- A Play grant made by the code before 081 (no end date) moves, and is refundable.
  PERFORM public.apply_play_event(pg_temp.u(35), true, now() - interval '1 day');
  PERFORM public.transfer_play_purchases(ARRAY[pg_temp.u(35)], pg_temp.u(36), now());
  PERFORM pg_temp.eq('old Play grant leaves the sender', pg_temp.active(pg_temp.u(35)), false);
  PERFORM pg_temp.eq('old Play grant reaches the receiver', pg_temp.active(pg_temp.u(36)), true);
  PERFORM public.end_purchase('play', 'GPA.old', true, now() + interval '1 second', pg_temp.u(36));
  PERFORM pg_temp.eq('old Play grant is refundable', pg_temp.active(pg_temp.u(36)), false);
END $$;

-- ── The functions the deployed code calls behave as before ───────────────────
DO $$
DECLARE a uuid := pg_temp.u(37); b uuid := pg_temp.u(38);
BEGIN
  PERFORM pg_temp.eq('grant play', public.grant_entitlement(a, 'play'), true);
  PERFORM pg_temp.eq('revoke play', public.revoke_play_entitlement(a), true);
  PERFORM pg_temp.eq('grant web', public.grant_entitlement(a, 'web'), true);
  PERFORM pg_temp.eq('play never replaces web', public.grant_entitlement(a, 'play'), false);
  PERFORM pg_temp.eq('revoke play leaves web', public.revoke_play_entitlement(a), false);
  PERFORM pg_temp.eq('play event', public.apply_play_event(b, true, now()), true);
  PERFORM pg_temp.eq('older play event ignored', public.apply_play_event(b, false, now() - interval '1 day'), false);
  PERFORM pg_temp.eq('newer play refund', public.apply_play_event(b, false, now() + interval '1 day'), true);
  PERFORM pg_temp.eq('refunded', pg_temp.active(b), false);
END $$;

-- ── Account deletion and privileges ──────────────────────────────────────────
DO $$
DECLARE f text;
BEGIN
  DELETE FROM public.entitlements WHERE user_id = pg_temp.u(1);
  PERFORM pg_temp.eq('deleting the account row deletes its purchases',
    (SELECT count(*) FROM public.entitlement_purchases WHERE user_id = pg_temp.u(1)), 0::bigint);

  PERFORM pg_temp.eq('RLS is on', (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.entitlement_purchases'::regclass), true);
  FOREACH f IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    PERFORM pg_temp.eq(f || ' cannot touch entitlement_purchases',
      has_table_privilege(f, 'public.entitlement_purchases', 'SELECT, INSERT, UPDATE, DELETE, TRUNCATE'), false);
    PERFORM pg_temp.eq(f || ' cannot write entitlements',
      has_table_privilege(f, 'public.entitlements', 'INSERT, UPDATE, DELETE, TRUNCATE')
      OR has_column_privilege(f, 'public.entitlements', 'expires_at', 'INSERT, UPDATE'), false);
  END LOOP;
  PERFORM pg_temp.eq('students can read their end date', has_column_privilege('authenticated', 'public.entitlements', 'expires_at', 'SELECT'), true);
  FOR f IN SELECT p.oid::regprocedure::text FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace
      AND p.proname IN ('apply_purchase', 'end_purchase', 'transfer_play_purchases', 'refresh_entitlement', 'grant_entitlement', 'apply_play_event') LOOP
    PERFORM pg_temp.eq(f || ' is server-only',
      has_function_privilege('anon', f, 'EXECUTE') OR has_function_privilege('authenticated', f, 'EXECUTE'), false);
    PERFORM pg_temp.eq(f || ' is callable by the server', has_function_privilege('service_role', f, 'EXECUTE'), true);
  END LOOP;
END $$;

-- The server role can really run them (table privileges included).
SET LOCAL ROLE service_role;
DO $$
DECLARE a uuid := '00000000-0000-4000-8000-000000000040'; b uuid := '00000000-0000-4000-8000-000000000039';
BEGIN
  IF public.apply_purchase(a, 'play', 'GPA.sr', '12m', 12, now()) IS NULL THEN RAISE EXCEPTION 'service_role cannot grant'; END IF;
  IF public.transfer_play_purchases(ARRAY[a], b, now()) <> 1 THEN RAISE EXCEPTION 'service_role cannot transfer'; END IF;
  PERFORM public.end_purchase('play', 'GPA.sr');
END $$;
RESET ROLE;

SELECT 'ok' AS result;
ROLLBACK;
