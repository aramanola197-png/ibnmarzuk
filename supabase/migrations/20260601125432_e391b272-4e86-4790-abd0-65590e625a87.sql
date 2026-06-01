
-- Add execution mode to projects
ALTER TABLE public.projects
  ADD COLUMN IF NOT EXISTS mode text NOT NULL DEFAULT 'planning'
    CHECK (mode IN ('planning', 'build'));

-- Track which agent ran each stage (for hidden router transparency)
ALTER TABLE public.runs
  ADD COLUMN IF NOT EXISTS agent text;

-- Link a project to its GitHub repo once pushed
ALTER TABLE public.projects
  ADD COLUMN IF NOT EXISTS github_repo_url text;

-- Per-user encrypted credentials (GitHub PAT for now)
CREATE TABLE IF NOT EXISTS public.user_credentials (
  user_id uuid NOT NULL,
  kind text NOT NULL,
  value text NOT NULL,
  meta jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, kind)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_credentials TO authenticated;
GRANT ALL ON public.user_credentials TO service_role;

ALTER TABLE public.user_credentials ENABLE ROW LEVEL SECURITY;

CREATE POLICY "own credentials select" ON public.user_credentials
  FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "own credentials insert" ON public.user_credentials
  FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "own credentials update" ON public.user_credentials
  FOR UPDATE TO authenticated USING (user_id = auth.uid());
CREATE POLICY "own credentials delete" ON public.user_credentials
  FOR DELETE TO authenticated USING (user_id = auth.uid());

CREATE TRIGGER trg_user_credentials_updated_at
  BEFORE UPDATE ON public.user_credentials
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
