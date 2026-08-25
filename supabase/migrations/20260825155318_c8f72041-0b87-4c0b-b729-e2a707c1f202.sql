CREATE TABLE IF NOT EXISTS public.admin_secrets (
  name TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
REVOKE ALL ON public.admin_secrets FROM anon, authenticated;
GRANT ALL ON public.admin_secrets TO service_role;
ALTER TABLE public.admin_secrets ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "admin_secrets_no_client_access" ON public.admin_secrets;
CREATE POLICY "admin_secrets_no_client_access" ON public.admin_secrets FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);