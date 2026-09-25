-- Grants hardening (approved by owner, 2026-09-25).
-- Server code writes exclusively with the service role (supabaseAdmin), which is
-- unaffected. RLS stays in place; this only removes table privileges that no RLS
-- policy permits anyway, so client behaviour is unchanged.

-- 1) user_roles: clients may only read (RLS "read own roles" / "admins read all").
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER
  ON TABLE public.user_roles FROM anon, authenticated;

-- 2) No TRUNCATE / TRIGGER / REFERENCES for client roles on any public table.
DO $$
DECLARE r record;
BEGIN
  FOR r IN
    SELECT c.relname
    FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p')
  LOOP
    EXECUTE format('REVOKE TRUNCATE, REFERENCES, TRIGGER ON TABLE public.%I FROM anon, authenticated', r.relname);
  END LOOP;
END $$;

-- Future tables created by the postgres role (migrations) no longer get them either.
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE TRUNCATE, REFERENCES, TRIGGER ON TABLES FROM anon, authenticated;

-- 3) Write grants where RLS allows no client write at all and the app never
--    writes with anon/authenticated keys (all writes go through supabaseAdmin).
REVOKE INSERT, UPDATE, DELETE ON TABLE
  public.admin_ai_change_sets,
  public.admin_ai_check_runs,
  public.admin_ai_conversations,
  public.admin_ai_file_changes,
  public.admin_ai_messages,
  public.admin_ai_prompt_versions,
  public.admin_change_log,
  public.admin_device_tokens,
  public.admin_recovery_codes,
  public.admin_repository_settings,
  public.api_rate_counters,
  public.feature_flags,
  public.post_submissions,
  public.site_theme,
  public.ui_texts
FROM anon, authenticated;

-- posts / site_content: write policies exist only for authenticated admins
-- (site_content is edited from the browser on /about), so only anon loses writes.
REVOKE INSERT, UPDATE, DELETE ON TABLE public.posts, public.site_content FROM anon;
