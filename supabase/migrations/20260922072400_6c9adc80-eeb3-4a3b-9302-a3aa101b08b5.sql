REVOKE ALL ON public.interaction_overrides FROM anon, authenticated;
GRANT ALL ON public.interaction_overrides TO service_role;
DROP POLICY IF EXISTS "No client access" ON public.interaction_overrides;
CREATE POLICY "No client access" ON public.interaction_overrides AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);