
-- Soft-delete columns on project_members
ALTER TABLE public.project_members
  ADD COLUMN IF NOT EXISTS removed_at timestamptz,
  ADD COLUMN IF NOT EXISTS removed_by uuid;

-- Partial unique index so a removed user can be re-added
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'project_members_pkey'
  ) THEN
    ALTER TABLE public.project_members DROP CONSTRAINT project_members_pkey;
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS project_members_active_unique
  ON public.project_members(project_id, user_id)
  WHERE removed_at IS NULL;

CREATE INDEX IF NOT EXISTS project_members_pk_lookup
  ON public.project_members(project_id, user_id);

-- Update helper functions to ignore removed members
CREATE OR REPLACE FUNCTION public.is_project_member(_project uuid, _user uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.project_members
    WHERE project_id = _project AND user_id = _user AND removed_at IS NULL
  );
$$;

CREATE OR REPLACE FUNCTION public.has_project_role(_project uuid, _user uuid, _role project_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.project_members
    WHERE project_id = _project AND user_id = _user AND role = _role AND removed_at IS NULL
  );
$$;

CREATE OR REPLACE FUNCTION public.can_edit_project(_project uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.project_members
    WHERE project_id = _project AND user_id = auth.uid()
      AND role IN ('owner','editor') AND removed_at IS NULL
  );
$$;

CREATE OR REPLACE FUNCTION public.my_project_role(_project uuid)
RETURNS project_role LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT role FROM public.project_members
  WHERE project_id = _project AND user_id = auth.uid() AND removed_at IS NULL
  LIMIT 1;
$$;

-- New permission helpers
CREATE OR REPLACE FUNCTION public.can_manage_members(_project uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.has_project_role(_project, auth.uid(), 'owner'::project_role);
$$;

CREATE OR REPLACE FUNCTION public.can_deploy_project(_project uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.has_project_role(_project, auth.uid(), 'owner'::project_role);
$$;

CREATE OR REPLACE FUNCTION public.can_publish_artifact(_project uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.can_edit_project(_project);
$$;

CREATE OR REPLACE FUNCTION public.can_push_github(_project uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.can_edit_project(_project);
$$;

-- =========================================================================
-- project_agent_assignments — historical record of who was assigned to a stage
-- =========================================================================
CREATE TABLE IF NOT EXISTS public.project_agent_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL,
  stage text NOT NULL,
  old_agent text,
  new_agent text NOT NULL,
  reason text NOT NULL DEFAULT 'reassign',
  changed_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS project_agent_assignments_project_idx
  ON public.project_agent_assignments(project_id, stage, created_at DESC);

GRANT SELECT, INSERT ON public.project_agent_assignments TO authenticated;
GRANT ALL ON public.project_agent_assignments TO service_role;
ALTER TABLE public.project_agent_assignments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "members view agent assignments"
  ON public.project_agent_assignments FOR SELECT TO authenticated
  USING (public.is_project_member(project_id, auth.uid()));

CREATE POLICY "editors insert agent assignments"
  ON public.project_agent_assignments FOR INSERT TO authenticated
  WITH CHECK (public.can_edit_project(project_id));

-- =========================================================================
-- execution_audit_logs
-- =========================================================================
CREATE TABLE IF NOT EXISTS public.execution_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL,
  run_id uuid,
  actor_id uuid,
  event_type text NOT NULL,
  payload jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS execution_audit_logs_project_idx
  ON public.execution_audit_logs(project_id, created_at DESC);
CREATE INDEX IF NOT EXISTS execution_audit_logs_event_idx
  ON public.execution_audit_logs(project_id, event_type, created_at DESC);

GRANT SELECT, INSERT ON public.execution_audit_logs TO authenticated;
GRANT ALL ON public.execution_audit_logs TO service_role;
ALTER TABLE public.execution_audit_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "members view audit logs"
  ON public.execution_audit_logs FOR SELECT TO authenticated
  USING (public.is_project_member(project_id, auth.uid()));

CREATE POLICY "members insert audit logs"
  ON public.execution_audit_logs FOR INSERT TO authenticated
  WITH CHECK (public.is_project_member(project_id, auth.uid()));

-- =========================================================================
-- execution_metrics
-- =========================================================================
CREATE TABLE IF NOT EXISTS public.execution_metrics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id uuid,
  project_id uuid NOT NULL,
  agent_count integer NOT NULL DEFAULT 0,
  artifact_count integer NOT NULL DEFAULT 0,
  runtime_seconds integer NOT NULL DEFAULT 0,
  tokens_used integer NOT NULL DEFAULT 0,
  estimated_cost numeric(10,4) NOT NULL DEFAULT 0,
  deployment_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS execution_metrics_project_idx
  ON public.execution_metrics(project_id, created_at DESC);

GRANT SELECT, INSERT, UPDATE ON public.execution_metrics TO authenticated;
GRANT ALL ON public.execution_metrics TO service_role;
ALTER TABLE public.execution_metrics ENABLE ROW LEVEL SECURITY;

CREATE POLICY "members view metrics"
  ON public.execution_metrics FOR SELECT TO authenticated
  USING (public.is_project_member(project_id, auth.uid()));

CREATE POLICY "editors insert metrics"
  ON public.execution_metrics FOR INSERT TO authenticated
  WITH CHECK (public.can_edit_project(project_id));

CREATE POLICY "editors update metrics"
  ON public.execution_metrics FOR UPDATE TO authenticated
  USING (public.can_edit_project(project_id));

CREATE TRIGGER execution_metrics_updated_at
  BEFORE UPDATE ON public.execution_metrics
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.project_agent_assignments;
ALTER PUBLICATION supabase_realtime ADD TABLE public.execution_audit_logs;
ALTER PUBLICATION supabase_realtime ADD TABLE public.execution_metrics;
