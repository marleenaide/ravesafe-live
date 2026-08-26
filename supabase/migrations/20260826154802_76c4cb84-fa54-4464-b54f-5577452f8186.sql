CREATE TABLE public.admin_passkeys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  credential_id text NOT NULL UNIQUE,
  public_key text NOT NULL,
  counter bigint NOT NULL DEFAULT 0,
  transports text[] NOT NULL DEFAULT '{}',
  label text,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_used_at timestamptz
);
GRANT ALL ON public.admin_passkeys TO service_role;
ALTER TABLE public.admin_passkeys ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admin_passkeys_no_client_access" ON public.admin_passkeys FOR ALL USING (false) WITH CHECK (false);

CREATE TABLE public.admin_passkey_challenges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  challenge text NOT NULL,
  kind text NOT NULL,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.admin_passkey_challenges TO service_role;
ALTER TABLE public.admin_passkey_challenges ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admin_passkey_challenges_no_client_access" ON public.admin_passkey_challenges FOR ALL USING (false) WITH CHECK (false);