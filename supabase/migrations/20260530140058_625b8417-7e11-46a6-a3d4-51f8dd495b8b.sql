
-- 1. uploads table
CREATE TABLE public.uploads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  project_id UUID,
  path TEXT NOT NULL,
  mime TEXT NOT NULL,
  size INTEGER NOT NULL,
  original_name TEXT NOT NULL,
  extracted_text TEXT,
  extracted_meta JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.uploads TO authenticated;
GRANT ALL ON public.uploads TO service_role;

ALTER TABLE public.uploads ENABLE ROW LEVEL SECURITY;

CREATE POLICY "own uploads select" ON public.uploads
  FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "own uploads insert" ON public.uploads
  FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "own uploads update" ON public.uploads
  FOR UPDATE TO authenticated USING (user_id = auth.uid());
CREATE POLICY "own uploads delete" ON public.uploads
  FOR DELETE TO authenticated USING (user_id = auth.uid());

CREATE INDEX idx_uploads_project ON public.uploads(project_id);
CREATE INDEX idx_uploads_user ON public.uploads(user_id);

-- 2. Storage bucket (private)
INSERT INTO storage.buckets (id, name, public) VALUES ('uploads', 'uploads', false)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "uploads owner read" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'uploads' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "uploads owner write" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'uploads' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "uploads owner update" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'uploads' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "uploads owner delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'uploads' AND auth.uid()::text = (storage.foldername(name))[1]);

-- 3. Unique constraint on artifacts for upsert
ALTER TABLE public.artifacts
  ADD CONSTRAINT artifacts_unique_tab_kind UNIQUE (project_id, tab, kind);

-- Allow updates so streaming can rewrite content
CREATE POLICY "own artifacts update" ON public.artifacts
  FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM projects p WHERE p.id = artifacts.project_id AND p.user_id = auth.uid()));

-- 4. Realtime
ALTER TABLE public.runs REPLICA IDENTITY FULL;
ALTER TABLE public.artifacts REPLICA IDENTITY FULL;
ALTER PUBLICATION supabase_realtime ADD TABLE public.runs;
ALTER PUBLICATION supabase_realtime ADD TABLE public.artifacts;
