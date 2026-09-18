CREATE TABLE public.interaction_overrides (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug_a text NOT NULL,
  slug_b text NOT NULL,
  level text NOT NULL,
  reason text NOT NULL,
  mechanism text,
  expert text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT interaction_overrides_pair_unique UNIQUE (slug_a, slug_b),
  CONSTRAINT interaction_overrides_level_check CHECK (level IN ('safe','synergy','caution','unsafe','danger','unknown')),
  CONSTRAINT interaction_overrides_order_check CHECK (slug_a < slug_b)
);

GRANT ALL ON public.interaction_overrides TO service_role;

ALTER TABLE public.interaction_overrides ENABLE ROW LEVEL SECURITY;

CREATE TRIGGER interaction_overrides_set_updated_at
BEFORE UPDATE ON public.interaction_overrides
FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();