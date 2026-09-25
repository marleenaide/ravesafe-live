CREATE TABLE public.api_rate_counters (
  bucket TEXT NOT NULL,
  day DATE NOT NULL DEFAULT CURRENT_DATE,
  hits INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (bucket, day)
);

-- Niemand außer dem Server (service_role) darf die Zähler sehen oder ändern.
GRANT ALL ON public.api_rate_counters TO service_role;

ALTER TABLE public.api_rate_counters ENABLE ROW LEVEL SECURITY;

-- Atomarer Zähler: erhöht den Tageszähler für einen Bucket und gibt den neuen Stand zurück.
CREATE OR REPLACE FUNCTION public.api_rate_hit(p_bucket TEXT)
RETURNS INTEGER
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
  RETURN v_hits;
END;
$$;

REVOKE ALL ON FUNCTION public.api_rate_hit(TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.api_rate_hit(TEXT) TO service_role;