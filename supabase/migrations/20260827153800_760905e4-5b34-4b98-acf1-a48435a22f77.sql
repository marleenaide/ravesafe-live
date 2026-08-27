CREATE TABLE public.error_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  fingerprint text NOT NULL,
  level text NOT NULL DEFAULT 'error',
  source text NOT NULL DEFAULT 'client',
  kind text NOT NULL DEFAULT 'exception',
  message text NOT NULL,
  stack text,
  path text,
  release text,
  environment text NOT NULL DEFAULT 'production',
  user_agent text,
  session_id text,
  status_code integer,
  request_url text,
  context jsonb,
  resolved boolean NOT NULL DEFAULT false
);

CREATE INDEX error_events_created_at_idx ON public.error_events (created_at DESC);
CREATE INDEX error_events_fingerprint_idx ON public.error_events (fingerprint);

GRANT ALL ON public.error_events TO service_role;

ALTER TABLE public.error_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "error_events_no_public_access" ON public.error_events FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));