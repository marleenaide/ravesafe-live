-- Ausdrückliche Sperr-Regel: weder Besucher noch angemeldete Nutzer dürfen die
-- Zähltabelle lesen oder verändern. Zugriff läuft ausschließlich über service_role.
CREATE POLICY "api_rate_counters: no public access"
ON public.api_rate_counters
FOR ALL
TO anon, authenticated
USING (false)
WITH CHECK (false);