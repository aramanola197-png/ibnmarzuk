
CREATE TABLE public.run_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL,
  stage text NOT NULL,
  agent text,
  event text NOT NULL,
  message text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX run_events_project_idx ON public.run_events (project_id, created_at);

GRANT SELECT, INSERT ON public.run_events TO authenticated;
GRANT ALL ON public.run_events TO service_role;

ALTER TABLE public.run_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "own run_events select" ON public.run_events
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.projects p WHERE p.id = run_events.project_id AND p.user_id = auth.uid()));

CREATE POLICY "own run_events insert" ON public.run_events
  FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.projects p WHERE p.id = run_events.project_id AND p.user_id = auth.uid()));

ALTER PUBLICATION supabase_realtime ADD TABLE public.run_events;
