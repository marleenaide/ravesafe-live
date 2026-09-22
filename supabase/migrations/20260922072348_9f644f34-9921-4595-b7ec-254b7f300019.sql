
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['admin_passkeys','admin_passkey_challenges','ai_knowledge','error_events','substance_overrides']
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE ALL ON public.%I FROM anon, authenticated', t);
    EXECUTE format('GRANT ALL ON public.%I TO service_role', t);
    EXECUTE format('DROP POLICY IF EXISTS "No client access" ON public.%I', t);
    EXECUTE format('CREATE POLICY "No client access" ON public.%I AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false)', t);
  END LOOP;
END $$;
