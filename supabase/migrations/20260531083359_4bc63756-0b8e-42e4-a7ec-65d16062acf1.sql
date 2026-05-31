CREATE TABLE public.artifact_versions (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  project_id uuid NOT NULL,
  tab text NOT NULL,
  kind text NOT NULL,
  title text NOT NULL,
  content_md text,
  content_json jsonb,
  version integer NOT NULL,
  source text,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE INDEX idx_artifact_versions_project ON public.artifact_versions(project_id, tab, kind, version DESC);

GRANT SELECT, INSERT, DELETE ON public.artifact_versions TO authenticated;
GRANT ALL ON public.artifact_versions TO service_role;

ALTER TABLE public.artifact_versions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "own artifact_versions select"
ON public.artifact_versions FOR SELECT TO authenticated
USING (EXISTS (SELECT 1 FROM public.projects p WHERE p.id = artifact_versions.project_id AND p.user_id = auth.uid()));

CREATE POLICY "own artifact_versions insert"
ON public.artifact_versions FOR INSERT TO authenticated
WITH CHECK (EXISTS (SELECT 1 FROM public.projects p WHERE p.id = artifact_versions.project_id AND p.user_id = auth.uid()));

CREATE POLICY "own artifact_versions delete"
ON public.artifact_versions FOR DELETE TO authenticated
USING (EXISTS (SELECT 1 FROM public.projects p WHERE p.id = artifact_versions.project_id AND p.user_id = auth.uid()));

ALTER PUBLICATION supabase_realtime ADD TABLE public.artifact_versions;
ALTER TABLE public.artifact_versions REPLICA IDENTITY FULL;