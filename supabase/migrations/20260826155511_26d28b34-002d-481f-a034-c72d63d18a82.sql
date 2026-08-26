CREATE TABLE public.admin_recovery_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code_hash text NOT NULL UNIQUE,
  label text,
  used_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);
GRANT ALL ON public.admin_recovery_codes TO service_role;
ALTER TABLE public.admin_recovery_codes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admin_recovery_codes_no_client_access" ON public.admin_recovery_codes FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);