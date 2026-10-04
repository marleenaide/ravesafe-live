-- Harden the legacy public.substances write surface.
--
-- The consolidated 2026-08-22 schema granted a FOR ALL policy to every
-- Supabase "authenticated" client. Current RaveSafe admin writes happen
-- server-side through service_role, so client mutation privileges are neither
-- required nor desirable.

ALTER TABLE public.substances ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Substances writable by authenticated" ON public.substances;

REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER
ON TABLE public.substances
FROM anon, authenticated;

GRANT SELECT ON TABLE public.substances TO anon, authenticated;
GRANT ALL ON TABLE public.substances TO service_role;
