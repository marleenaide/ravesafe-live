-- Harden admin policies on public.posts against anonymous (is_anonymous) JWTs
DROP POLICY IF EXISTS "Admins can read all posts" ON public.posts;
CREATE POLICY "Admins can read all posts" ON public.posts
  FOR SELECT TO authenticated
  USING (coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false
         AND has_role(auth.uid(), 'admin'::app_role));

DROP POLICY IF EXISTS "Admins can update posts" ON public.posts;
CREATE POLICY "Admins can update posts" ON public.posts
  FOR UPDATE TO authenticated
  USING (coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false
         AND has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false
         AND has_role(auth.uid(), 'admin'::app_role));

DROP POLICY IF EXISTS "Admins can delete posts" ON public.posts;
CREATE POLICY "Admins can delete posts" ON public.posts
  FOR DELETE TO authenticated
  USING (coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false
         AND has_role(auth.uid(), 'admin'::app_role));

DROP POLICY IF EXISTS "Admins can insert posts" ON public.posts;
CREATE POLICY "Admins can insert posts" ON public.posts
  FOR INSERT TO authenticated
  WITH CHECK (coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false
         AND has_role(auth.uid(), 'admin'::app_role));