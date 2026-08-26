DROP POLICY IF EXISTS "Admins can update site content" ON public.site_content;
DROP POLICY IF EXISTS "Admins can delete site content" ON public.site_content;
DROP POLICY IF EXISTS "Admins can insert site content" ON public.site_content;

CREATE POLICY "Admins can insert site content"
ON public.site_content FOR INSERT TO authenticated
WITH CHECK (
  coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false
  AND public.has_role(auth.uid(), 'admin')
);

CREATE POLICY "Admins can update site content"
ON public.site_content FOR UPDATE TO authenticated
USING (
  coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false
  AND public.has_role(auth.uid(), 'admin')
)
WITH CHECK (
  coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false
  AND public.has_role(auth.uid(), 'admin')
);

CREATE POLICY "Admins can delete site content"
ON public.site_content FOR DELETE TO authenticated
USING (
  coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false
  AND public.has_role(auth.uid(), 'admin')
);