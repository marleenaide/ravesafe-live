CREATE TABLE IF NOT EXISTS public.admin_device_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  label text NOT NULL DEFAULT 'Gerät',
  token_hash text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_used_at timestamptz,
  expires_at timestamptz,
  revoked boolean NOT NULL DEFAULT false
);
GRANT ALL ON public.admin_device_tokens TO service_role;
ALTER TABLE public.admin_device_tokens ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "admin_device_tokens_no_client_access" ON public.admin_device_tokens;
CREATE POLICY "admin_device_tokens_no_client_access" ON public.admin_device_tokens FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);