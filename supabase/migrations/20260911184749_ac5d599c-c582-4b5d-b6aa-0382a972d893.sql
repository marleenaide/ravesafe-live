CREATE TABLE public.admin_ai_conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL DEFAULT 'RaveSafe Arbeitschat',
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived')),
  archived_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.admin_ai_conversations TO service_role;
ALTER TABLE public.admin_ai_conversations ENABLE ROW LEVEL SECURITY;

CREATE UNIQUE INDEX admin_ai_one_active_conversation
  ON public.admin_ai_conversations ((status)) WHERE status = 'active';

CREATE TABLE public.admin_ai_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES public.admin_ai_conversations(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('user', 'assistant', 'system', 'tool')),
  content text NOT NULL DEFAULT '',
  parts jsonb NOT NULL DEFAULT '[]'::jsonb,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  model text,
  provider text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.admin_ai_messages TO service_role;
ALTER TABLE public.admin_ai_messages ENABLE ROW LEVEL SECURITY;
CREATE INDEX admin_ai_messages_conversation_created_idx
  ON public.admin_ai_messages (conversation_id, created_at);

CREATE TABLE public.admin_ai_change_sets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid REFERENCES public.admin_ai_conversations(id) ON DELETE SET NULL,
  title text NOT NULL,
  prompt text NOT NULL,
  summary text,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'checking', 'ready', 'approved', 'applied', 'rejected', 'failed')),
  risk text NOT NULL DEFAULT 'medium' CHECK (risk IN ('low', 'medium', 'high')),
  branch_name text,
  commit_sha text,
  compare_url text,
  approved_at timestamptz,
  applied_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.admin_ai_change_sets TO service_role;
ALTER TABLE public.admin_ai_change_sets ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.admin_ai_file_changes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  change_set_id uuid NOT NULL REFERENCES public.admin_ai_change_sets(id) ON DELETE CASCADE,
  path text NOT NULL,
  action text NOT NULL DEFAULT 'update' CHECK (action IN ('create', 'update', 'delete')),
  old_content text,
  new_content text,
  reason text,
  risk text NOT NULL DEFAULT 'medium' CHECK (risk IN ('low', 'medium', 'high')),
  selected boolean NOT NULL DEFAULT true,
  validation jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.admin_ai_file_changes TO service_role;
ALTER TABLE public.admin_ai_file_changes ENABLE ROW LEVEL SECURITY;
CREATE INDEX admin_ai_file_changes_set_idx ON public.admin_ai_file_changes (change_set_id);

CREATE TABLE public.admin_ai_check_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  change_set_id uuid REFERENCES public.admin_ai_change_sets(id) ON DELETE CASCADE,
  kind text NOT NULL,
  status text NOT NULL CHECK (status IN ('queued', 'running', 'passed', 'warning', 'failed')),
  summary text,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  external_url text,
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz
);
GRANT ALL ON public.admin_ai_check_runs TO service_role;
ALTER TABLE public.admin_ai_check_runs ENABLE ROW LEVEL SECURITY;
CREATE INDEX admin_ai_check_runs_set_idx ON public.admin_ai_check_runs (change_set_id, started_at DESC);

CREATE TABLE public.admin_ai_prompt_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  scope text NOT NULL CHECK (scope IN ('coding', 'design', 'content', 'quality')),
  version integer NOT NULL,
  name text NOT NULL,
  prompt text NOT NULL,
  active boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (scope, version)
);
GRANT ALL ON public.admin_ai_prompt_versions TO service_role;
ALTER TABLE public.admin_ai_prompt_versions ENABLE ROW LEVEL SECURITY;
CREATE UNIQUE INDEX admin_ai_one_active_prompt_per_scope
  ON public.admin_ai_prompt_versions (scope) WHERE active = true;

CREATE TABLE public.admin_repository_settings (
  id text PRIMARY KEY DEFAULT 'default',
  owner text NOT NULL,
  repository text NOT NULL,
  default_branch text NOT NULL DEFAULT 'main',
  work_branch_prefix text NOT NULL DEFAULT 'marleen',
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.admin_repository_settings TO service_role;
ALTER TABLE public.admin_repository_settings ENABLE ROW LEVEL SECURITY;

CREATE TRIGGER admin_ai_conversations_set_updated_at
  BEFORE UPDATE ON public.admin_ai_conversations
  FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();
CREATE TRIGGER admin_ai_change_sets_set_updated_at
  BEFORE UPDATE ON public.admin_ai_change_sets
  FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();
CREATE TRIGGER admin_repository_settings_set_updated_at
  BEFORE UPDATE ON public.admin_repository_settings
  FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

INSERT INTO public.admin_repository_settings (id, owner, repository, default_branch, work_branch_prefix)
VALUES ('default', 'justinspoden2912LBL', 'ravesave', 'main', 'marleen')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.admin_ai_prompt_versions (scope, version, name, prompt, active) VALUES
('coding', 1, 'Sicherer Coding-Assistent', 'Analysiere zuerst den bestehenden Code. Erstelle nachvollziehbare, minimale und vollständig prüfbare Änderungsvorschläge. Verändere niemals Secrets, Authentifizierungskern oder generierte Dateien.', true),
('design', 1, 'RaveSafe Designpartner', 'Bewahre RaveSafes visuelle Sprache. Prüfe mobile und Desktop-Darstellung, Kontrast, Überläufe und Bedienbarkeit. Schlage Varianten vor, bevor du Änderungen festlegst.', true),
('content', 1, 'Harm-Reduction Redaktion', 'Formuliere sachlich, vorsichtig und ohne absolute Sicherheitsversprechen. Kennzeichne Unsicherheit und Quellenlücken. Medizinische Inhalte benötigen erhöhte Prüfung.', true),
('quality', 1, 'Release-Prüfung', 'Prüfe betroffene Abläufe, TypeScript, Lint, Build, Sicherheit, mobile Darstellung und bekannte Risiken. Fehlgeschlagene Pflichtprüfungen blockieren die Freigabe.', true);