-- 1. Roles enum
CREATE TYPE public.project_role AS ENUM ('owner', 'editor', 'viewer');

-- 2. project_members table
CREATE TABLE public.project_members (
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  role public.project_role NOT NULL DEFAULT 'editor',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (project_id, user_id)
);
CREATE UNIQUE INDEX project_members_one_owner
  ON public.project_members (project_id)
  WHERE role = 'owner';
CREATE INDEX project_members_user_idx ON public.project_members(user_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.project_members TO authenticated;
GRANT ALL ON public.project_members TO service_role;
ALTER TABLE public.project_members ENABLE ROW LEVEL SECURITY;

-- 3. Authorization helpers (SECURITY DEFINER — avoid recursive RLS)
CREATE OR REPLACE FUNCTION public.is_project_member(_project uuid, _user uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.project_members
    WHERE project_id = _project AND user_id = _user
  );
$$;

CREATE OR REPLACE FUNCTION public.has_project_role(_project uuid, _user uuid, _role public.project_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.project_members
    WHERE project_id = _project AND user_id = _user AND role = _role
  );
$$;

CREATE OR REPLACE FUNCTION public.can_edit_project(_project uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.project_members
    WHERE project_id = _project
      AND user_id = auth.uid()
      AND role IN ('owner','editor')
  );
$$;

CREATE OR REPLACE FUNCTION public.my_project_role(_project uuid)
RETURNS public.project_role LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT role FROM public.project_members
  WHERE project_id = _project AND user_id = auth.uid()
  LIMIT 1;
$$;

-- 4. project_members policies
CREATE POLICY "members can view roster" ON public.project_members
  FOR SELECT TO authenticated
  USING (public.is_project_member(project_id, auth.uid()));

CREATE POLICY "owners manage members insert" ON public.project_members
  FOR INSERT TO authenticated
  WITH CHECK (public.has_project_role(project_id, auth.uid(), 'owner'));

CREATE POLICY "owners manage members update" ON public.project_members
  FOR UPDATE TO authenticated
  USING (public.has_project_role(project_id, auth.uid(), 'owner'));

CREATE POLICY "owners manage members delete" ON public.project_members
  FOR DELETE TO authenticated
  USING (public.has_project_role(project_id, auth.uid(), 'owner'));

-- 5. Backfill existing project owners
INSERT INTO public.project_members (project_id, user_id, role)
SELECT id, user_id, 'owner' FROM public.projects
ON CONFLICT DO NOTHING;

-- 6. Auto-add creator as owner on new projects
CREATE OR REPLACE FUNCTION public.add_project_owner()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.project_members (project_id, user_id, role)
  VALUES (NEW.id, NEW.user_id, 'owner')
  ON CONFLICT DO NOTHING;
  RETURN NEW;
END; $$;

CREATE TRIGGER projects_add_owner
  AFTER INSERT ON public.projects
  FOR EACH ROW EXECUTE FUNCTION public.add_project_owner();

-- 7. Rewrite policies on projects + related tables (members-scoped)

-- projects
DROP POLICY IF EXISTS "own projects select" ON public.projects;
DROP POLICY IF EXISTS "own projects insert" ON public.projects;
DROP POLICY IF EXISTS "own projects update" ON public.projects;
DROP POLICY IF EXISTS "own projects delete" ON public.projects;

CREATE POLICY "members view projects" ON public.projects
  FOR SELECT TO authenticated
  USING (public.is_project_member(id, auth.uid()));
CREATE POLICY "create own projects" ON public.projects
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());
CREATE POLICY "editors update projects" ON public.projects
  FOR UPDATE TO authenticated
  USING (public.can_edit_project(id));
CREATE POLICY "owners delete projects" ON public.projects
  FOR DELETE TO authenticated
  USING (public.has_project_role(id, auth.uid(), 'owner'));

-- runs
DROP POLICY IF EXISTS "own runs select" ON public.runs;
DROP POLICY IF EXISTS "own runs insert" ON public.runs;
DROP POLICY IF EXISTS "own runs update" ON public.runs;
CREATE POLICY "members view runs" ON public.runs
  FOR SELECT TO authenticated USING (public.is_project_member(project_id, auth.uid()));
CREATE POLICY "editors insert runs" ON public.runs
  FOR INSERT TO authenticated WITH CHECK (public.can_edit_project(project_id));
CREATE POLICY "editors update runs" ON public.runs
  FOR UPDATE TO authenticated USING (public.can_edit_project(project_id));

-- artifacts
DROP POLICY IF EXISTS "own artifacts select" ON public.artifacts;
DROP POLICY IF EXISTS "own artifacts insert" ON public.artifacts;
DROP POLICY IF EXISTS "own artifacts update" ON public.artifacts;
DROP POLICY IF EXISTS "own artifacts delete" ON public.artifacts;
CREATE POLICY "members view artifacts" ON public.artifacts
  FOR SELECT TO authenticated USING (public.is_project_member(project_id, auth.uid()));
CREATE POLICY "editors insert artifacts" ON public.artifacts
  FOR INSERT TO authenticated WITH CHECK (public.can_edit_project(project_id));
CREATE POLICY "editors update artifacts" ON public.artifacts
  FOR UPDATE TO authenticated USING (public.can_edit_project(project_id));
CREATE POLICY "editors delete artifacts" ON public.artifacts
  FOR DELETE TO authenticated USING (public.can_edit_project(project_id));

-- artifact_versions
DROP POLICY IF EXISTS "own artifact_versions select" ON public.artifact_versions;
DROP POLICY IF EXISTS "own artifact_versions insert" ON public.artifact_versions;
DROP POLICY IF EXISTS "own artifact_versions delete" ON public.artifact_versions;
CREATE POLICY "members view artifact_versions" ON public.artifact_versions
  FOR SELECT TO authenticated USING (public.is_project_member(project_id, auth.uid()));
CREATE POLICY "editors insert artifact_versions" ON public.artifact_versions
  FOR INSERT TO authenticated WITH CHECK (public.can_edit_project(project_id));
CREATE POLICY "editors delete artifact_versions" ON public.artifact_versions
  FOR DELETE TO authenticated USING (public.can_edit_project(project_id));

-- run_events
DROP POLICY IF EXISTS "own run_events select" ON public.run_events;
DROP POLICY IF EXISTS "own run_events insert" ON public.run_events;
CREATE POLICY "members view run_events" ON public.run_events
  FOR SELECT TO authenticated USING (public.is_project_member(project_id, auth.uid()));
CREATE POLICY "editors insert run_events" ON public.run_events
  FOR INSERT TO authenticated WITH CHECK (public.can_edit_project(project_id));

-- 8. Stage snapshots table
CREATE TABLE public.project_stage_snapshots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  stage text NOT NULL,
  agent text,
  triggered_by uuid,
  reason text NOT NULL DEFAULT 'rerun',
  run_snapshot jsonb,
  artifact_snapshot jsonb,
  version_snapshot jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX project_stage_snapshots_project_idx
  ON public.project_stage_snapshots(project_id, stage, created_at DESC);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.project_stage_snapshots TO authenticated;
GRANT ALL ON public.project_stage_snapshots TO service_role;

ALTER TABLE public.project_stage_snapshots ENABLE ROW LEVEL SECURITY;

CREATE POLICY "members view snapshots" ON public.project_stage_snapshots
  FOR SELECT TO authenticated USING (public.is_project_member(project_id, auth.uid()));
CREATE POLICY "editors insert snapshots" ON public.project_stage_snapshots
  FOR INSERT TO authenticated WITH CHECK (public.can_edit_project(project_id));

-- 9. Add 'stale' to project_status enum (used by runs.status)
ALTER TYPE public.project_status ADD VALUE IF NOT EXISTS 'stale';

-- 10. Realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.project_stage_snapshots;
ALTER PUBLICATION supabase_realtime ADD TABLE public.project_members;