ALTER TABLE public.admin_change_log
  ADD COLUMN IF NOT EXISTS prompt text,
  ADD COLUMN IF NOT EXISTS category text,
  ADD COLUMN IF NOT EXISTS risk text,
  ADD COLUMN IF NOT EXISTS reason text;
CREATE INDEX IF NOT EXISTS admin_change_log_created_at_idx ON public.admin_change_log (created_at DESC);