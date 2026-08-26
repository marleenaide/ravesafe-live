DROP POLICY IF EXISTS "Admins can read all roles" ON public.user_roles;
DROP POLICY IF EXISTS "Users can read own roles" ON public.user_roles;

REVOKE ALL ON public.user_roles FROM anon;
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;

ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own roles"
ON public.user_roles FOR SELECT TO authenticated
USING (
  auth.uid() IS NOT NULL
  AND coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false
  AND user_id = auth.uid()
);

CREATE POLICY "Admins can read all roles"
ON public.user_roles FOR SELECT TO authenticated
USING (
  auth.uid() IS NOT NULL
  AND coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false
  AND public.has_role(auth.uid(), 'admin'::app_role)
);