-- Migration 080: Server-time RPC for clock-skew-safe delta sync + monotonic
-- consent withdrawal against forward-skewed client clocks.
--
-- 1. `public.server_now()` returns Postgres UTC epoch milliseconds so mobile/web
--    clients never stamp `last_synced_at` using a fast device clock that would
--    silently skip future catalog updates and content_status_feed unpublishes.
-- 2. `public.strip_unconsented_settings()` extends migration 077 so that when a
--    withdrawal lands after a prior grant whose timestamp came from a fast clock,
--    `sensitiveWithdrawnAt` is clamped above `OLD.settings.sensitiveConsentAt`,
--    guaranteeing the stale grant can never resurrect withdrawn sensitive data.

SET LOCAL lock_timeout = '5s';

CREATE OR REPLACE FUNCTION public.server_now()
RETURNS bigint
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT (extract(epoch FROM clock_timestamp()) * 1000)::bigint;
$$;

REVOKE ALL ON FUNCTION public.server_now() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.server_now() TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.strip_unconsented_settings()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_key           text;
  v_granted       numeric := 0;
  v_withdrawn     numeric := 0;
  v_old_granted   numeric := 0;
  v_old_withdrawn numeric := 0;
  v_server_ms     numeric := floor(extract(epoch FROM clock_timestamp()) * 1000);
BEGIN
  IF jsonb_typeof(NEW.settings) IS DISTINCT FROM 'object' THEN
    RETURN NEW;
  END IF;

  IF jsonb_typeof(NEW.settings -> 'sensitiveConsentAt') = 'number' THEN
    v_granted := (NEW.settings ->> 'sensitiveConsentAt')::numeric;
  END IF;
  IF jsonb_typeof(NEW.settings -> 'sensitiveWithdrawnAt') = 'number' THEN
    v_withdrawn := (NEW.settings ->> 'sensitiveWithdrawnAt')::numeric;
  END IF;

  IF TG_OP = 'UPDATE' AND jsonb_typeof(OLD.settings) = 'object' THEN
    IF jsonb_typeof(OLD.settings -> 'sensitiveConsentAt') = 'number' THEN
      v_old_granted := (OLD.settings ->> 'sensitiveConsentAt')::numeric;
    END IF;
    IF jsonb_typeof(OLD.settings -> 'sensitiveWithdrawnAt') = 'number' THEN
      v_old_withdrawn := (OLD.settings ->> 'sensitiveWithdrawnAt')::numeric;
    END IF;

    -- Keep the highest withdrawal timestamp seen on this row.
    IF v_old_withdrawn > v_withdrawn THEN
      v_withdrawn := v_old_withdrawn;
      NEW.settings := jsonb_set(NEW.settings, '{sensitiveWithdrawnAt}', to_jsonb(v_withdrawn));
    END IF;

    -- If this write is withdrawing consent (sensitiveWithdrawnAt advanced and
    -- sensitiveConsentAt = 0), clamp above any previously stored grant (which
    -- may have come from a fast device clock) and server time so a stale device
    -- holding that old grant can never resurrect withdrawn sensitive details.
    IF v_granted = 0 AND v_withdrawn > v_old_withdrawn THEN
      v_withdrawn := GREATEST(v_withdrawn, v_server_ms, v_old_granted + 1);
      NEW.settings := jsonb_set(NEW.settings, '{sensitiveWithdrawnAt}', to_jsonb(v_withdrawn));
    END IF;
  END IF;

  IF v_granted > 0 AND v_granted > v_withdrawn THEN
    RETURN NEW;
  END IF;

  IF v_granted <> 0 THEN
    NEW.settings := jsonb_set(NEW.settings, '{sensitiveConsentAt}', '0'::jsonb);
  END IF;
  FOREACH v_key IN ARRAY ARRAY['incomeBracket', 'gwa', 'hsGwaG8', 'hsGwaG9', 'hsGwaG10', 'hsGwaG11'] LOOP
    IF NEW.settings ? v_key THEN
      NEW.settings := jsonb_set(NEW.settings, ARRAY[v_key], 'null'::jsonb);
    END IF;
  END LOOP;
  IF NEW.settings ? 'isIndigenous' THEN
    NEW.settings := jsonb_set(NEW.settings, ARRAY['isIndigenous'], 'false'::jsonb);
  END IF;
  RETURN NEW;
END;
$$;
