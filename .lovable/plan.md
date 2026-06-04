# APEX OS v5.3 — Collaboration, Governance & Auditability

This plan completes the v5.2 collaboration foundation by mounting the Access tab, adding governance gates around GitHub/deploy/publish actions, introducing soft member removal, a full audit log, agent assignment history, snapshot restore, and execution metrics.

Global RBAC stays deferred to v6. Owner/Editor/Viewer remains the only authorization model.

---

## 1. Database (single migration)

New tables (all RLS-enabled, with grants):

- `project_agent_assignments` — `id, project_id, stage, old_agent, new_agent, reason, changed_by, created_at`. Members read; editors insert.
- `execution_audit_logs` — `id, project_id, run_id (nullable), actor_id, event_type, payload jsonb, created_at`. Members read; editors insert.
- `execution_metrics` — `id, run_id, project_id, agent_count, artifact_count, runtime_seconds, tokens_used, estimated_cost numeric, deployment_count, created_at`. Members read; editors insert/update.

Schema changes:

- `project_members`: add `removed_at timestamptz`, `removed_by uuid`. Update `is_project_member`, `can_edit_project`, `has_project_role`, `my_project_role` to filter `removed_at IS NULL`. Active-member uniqueness preserved via partial unique index on `(project_id, user_id) WHERE removed_at IS NULL`.
- `project_stage_snapshots`: enable restore by allowing snapshot reads + a new `restore` reason value (already free-form text, no schema change needed).
- Realtime: add new tables to `supabase_realtime` publication.

Auth helper additions:

- `can_deploy_project(uuid)` — owner only by default (editor flag deferred).
- `can_publish_artifact(uuid)` — owner + editor.
- `can_push_github(uuid)` — owner + editor (same as `can_edit_project`, kept as alias for clarity).
- `can_manage_members(uuid)` — owner only.

## 2. Server functions

`src/lib/members.functions.ts`:

- Update `removeMember` → soft delete: `update set removed_at = now(), removed_by = auth.uid()`. Owner only; cannot remove the last owner.
- `listMembers` → filter `removed_at IS NULL` by default; new `include_removed` flag for the Access tab "Removed" view.
- New `transferOwnership({ project_id, new_owner_id })` — owner only; demotes current owner to editor.

`src/lib/projects.functions.ts`:

- `reassignStage` → after update, insert `project_agent_assignments` and `execution_audit_logs` rows (event_type `agent.reassigned`).
- `rerunStage` → audit `stage.rerun.started` / `stage.rerun.completed`; on completion, upsert `execution_metrics` for the run (artifact_count, runtime_seconds from started/finished_at).
- New `restoreSnapshot({ project_id, snapshot_id })` — owner-only. Snapshot current, write artifact back from `artifact_snapshot`, mark downstream stages stale, audit `snapshot.restore.started/completed`.
- New `listAuditLogs({ project_id, limit, cursor })`.
- New `listAgentAssignments({ project_id, stage })`.
- New `listExecutionMetrics({ project_id })`.

`src/lib/github.functions.ts`:

- `pushToGithub` → assert `can_push_github`; on deny, audit `github.permission.denied` and throw "You do not have permission to perform GitHub operations."; on success audit `github.push`.

(Deployment + artifact publishing functions don't exist yet — add gate helpers + audit-only stubs so the v6 deploy worker plugs in without rewrites. Stubs documented in section 4.)

## 3. UI

`src/routes/_authenticated/projects.$id.tsx` — add two new tabs alongside existing ones:

- **Access** → mounts `<MembersPanel />` plus a "Removed members" disclosure (read-only).
- **Audit** → `<AuditLogPanel />` (timeline grouped by day, actor avatar, event chip, expandable payload).

New components:

- `src/components/AuditLogPanel.tsx` — paginated list driven by `listAuditLogs`.
- `src/components/StaleBadge.tsx` — amber `STALE` chip with tooltip "Upstream stage changed. Rerun to refresh." Used in status sidebar, workflow timeline, execution inspector, stage cards.
- `src/components/ExecutionMetricsCard.tsx` — dashboard tile (duration, cost estimate, agents used, artifacts, deployments). Mounted on project overview tab.
- Extend `src/components/StageHistory.tsx` → add "Agent History" sub-section above snapshots; add **Restore** button on each snapshot row (owner-only, disabled with tooltip otherwise).
- Extend `src/components/StageControls.tsx` → already takes `canEdit`; add explicit "Read-only access" tooltip on disabled buttons.
- Extend `src/components/MembersPanel.tsx` → show `created_at`, status (Active/Removed), Transfer Ownership action (owner only).
- Extend `src/components/GitHubPushDialog.tsx` → hide/disable for viewers with denial copy.

## 4. Permission helpers (frontend)

`src/lib/permissions.ts` (new):

```ts
export type ProjectRole = 'owner' | 'editor' | 'viewer';
export const can = {
  edit:    (r) => r === 'owner' || r === 'editor',
  manage:  (r) => r === 'owner',
  deploy:  (r) => r === 'owner',
  publish: (r) => r === 'owner' || r === 'editor',
  push:    (r) => r === 'owner' || r === 'editor',
};
```

Drives `canEdit` passed to `StageControls`, plus the `disabled` state on GitHub push, deploy, publish buttons. Server functions remain the source of truth — the `can_*` SQL helpers + `assertCan*` server-side checks back them up.

## 5. Realtime

`useProjectRealtime` already listens to members/snapshots. Add subscriptions for `execution_audit_logs`, `project_agent_assignments`, `execution_metrics`.

## 6. Out of scope for this PR

- Editor-deploy feature flag UI (helper exists, gated to owner today).
- Actual deploy worker / public-publish pipeline (gates + audit hooks ready; the work is the v6 deploy story).
- Restoring members after soft delete (UI shows them but no "Restore" button yet — easy follow-up).
- Hard cap / billing on `estimated_cost` (column exists, populated as `0` until the AI gateway emits token usage in a follow-up).

## 7. Files

**New:** migration, `src/lib/permissions.ts`, `src/components/AuditLogPanel.tsx`, `src/components/StaleBadge.tsx`, `src/components/ExecutionMetricsCard.tsx`.

**Edited:** `members.functions.ts`, `projects.functions.ts`, `github.functions.ts`, `MembersPanel.tsx`, `StageHistory.tsx`, `StageControls.tsx`, `GitHubPushDialog.tsx`, `projects.$id.tsx`, `useProjectRealtime.ts`, `types.ts` (regenerated post-migration).

Want me to proceed?
