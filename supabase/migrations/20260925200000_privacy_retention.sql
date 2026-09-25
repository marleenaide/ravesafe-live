-- Datenschutz: Aufbewahrungsfristen durchsetzen (ohne pg_cron).
-- * api_rate_counters: Tageszähler der Rate-Limits nach 2 Tagen löschen.
-- * page_views / usage_events: Statistikdaten nach 14 Monaten löschen.
-- Die Bereinigung läuft stichprobenartig (ca. jeder 50. Aufruf) innerhalb von
-- api_rate_hit, das von den geschützten API-Endpunkten ohnehin aufgerufen wird.

CREATE OR REPLACE FUNCTION public.privacy_retention_cleanup()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  DELETE FROM public.api_rate_counters WHERE day < CURRENT_DATE - 2;
  DELETE FROM public.page_views WHERE created_at < now() - interval '14 months';
  DELETE FROM public.usage_events WHERE created_at < now() - interval '14 months';
END;
$$;

REVOKE ALL ON FUNCTION public.privacy_retention_cleanup() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.privacy_retention_cleanup() TO service_role;

CREATE OR REPLACE FUNCTION public.api_rate_hit(p_bucket text)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_hits INTEGER;
BEGIN
  INSERT INTO public.api_rate_counters (bucket, day, hits)
  VALUES (p_bucket, CURRENT_DATE, 1)
  ON CONFLICT (bucket, day)
  DO UPDATE SET hits = api_rate_counters.hits + 1
  RETURNING hits INTO v_hits;

  IF random() < 0.02 THEN
    PERFORM public.privacy_retention_cleanup();
  END IF;

  RETURN v_hits;
END;
$$;

REVOKE ALL ON FUNCTION public.api_rate_hit(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.api_rate_hit(text) TO service_role;
