REVOKE EXECUTE ON FUNCTION public.is_project_member(uuid, uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.has_project_role(uuid, uuid, public.project_role) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.can_edit_project(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.my_project_role(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.add_project_owner() FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.can_edit_project(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.my_project_role(uuid) TO authenticated;