
-- 1) Restrict audit log inserts to editors/owners + enforce actor_id = auth.uid()
DROP POLICY IF EXISTS "members insert audit logs" ON public.execution_audit_logs;

CREATE POLICY "editors insert audit logs"
ON public.execution_audit_logs
FOR INSERT
TO authenticated
WITH CHECK (
  public.can_edit_project(project_id)
  AND actor_id = auth.uid()
);

-- 2) Revoke EXECUTE on internal SECURITY DEFINER helpers from anon
REVOKE EXECUTE ON FUNCTION public.is_project_member(uuid, uuid) FROM anon, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.my_project_role(uuid) FROM anon, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.has_project_role(uuid, uuid, public.project_role) FROM anon, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.can_edit_project(uuid) FROM anon, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.can_publish_artifact(uuid) FROM anon, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.can_push_github(uuid) FROM anon, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.can_manage_members(uuid) FROM anon, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.can_deploy_project(uuid) FROM anon, PUBLIC;

-- Keep authenticated able to call them (required by RLS USING/WITH CHECK expressions)
GRANT EXECUTE ON FUNCTION public.is_project_member(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.my_project_role(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.has_project_role(uuid, uuid, public.project_role) TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_edit_project(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_publish_artifact(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_push_github(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_manage_members(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_deploy_project(uuid) TO authenticated;
