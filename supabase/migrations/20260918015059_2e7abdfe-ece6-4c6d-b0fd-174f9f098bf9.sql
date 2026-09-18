DROP POLICY IF EXISTS "substance_overrides: public read" ON public.substance_overrides;
REVOKE ALL ON TABLE public.substance_overrides FROM anon, authenticated;
GRANT ALL ON TABLE public.substance_overrides TO service_role;