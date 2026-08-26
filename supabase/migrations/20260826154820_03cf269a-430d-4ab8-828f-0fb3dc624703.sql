DROP POLICY IF EXISTS "admin_passkeys_no_client_access" ON public.admin_passkeys;
DROP POLICY IF EXISTS "admin_passkey_challenges_no_client_access" ON public.admin_passkey_challenges;
REVOKE ALL ON public.admin_passkeys FROM anon, authenticated;
REVOKE ALL ON public.admin_passkey_challenges FROM anon, authenticated;