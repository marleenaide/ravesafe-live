CREATE POLICY "No client access to admin AI conversations"
ON public.admin_ai_conversations FOR ALL TO anon, authenticated
USING (false) WITH CHECK (false);

CREATE POLICY "No client access to admin AI messages"
ON public.admin_ai_messages FOR ALL TO anon, authenticated
USING (false) WITH CHECK (false);

CREATE POLICY "No client access to admin AI change sets"
ON public.admin_ai_change_sets FOR ALL TO anon, authenticated
USING (false) WITH CHECK (false);

CREATE POLICY "No client access to admin AI file changes"
ON public.admin_ai_file_changes FOR ALL TO anon, authenticated
USING (false) WITH CHECK (false);

CREATE POLICY "No client access to admin AI check runs"
ON public.admin_ai_check_runs FOR ALL TO anon, authenticated
USING (false) WITH CHECK (false);

CREATE POLICY "No client access to admin AI prompt versions"
ON public.admin_ai_prompt_versions FOR ALL TO anon, authenticated
USING (false) WITH CHECK (false);

CREATE POLICY "No client access to admin repository settings"
ON public.admin_repository_settings FOR ALL TO anon, authenticated
USING (false) WITH CHECK (false);