## Goal

Gate **agent reassignment** and **stage rerun** to Owner/Editor on a project, using a new per-project collaborator model. Also add **execution stage history** (snapshot before rerun) and make rerun **invalidate downstream stages** while preserving upstream ones.

Global RBAC is explicitly deferred to v6.

---

## 1. Data model

New table `project_members`:

| column | type | notes |
|---|---|---|
| project_id | uuid | FK → projects.id (cascade) |
| user_id | uuid | references auth.users |
| role | enum `project_role` (`owner`, `editor`, `viewer`) | |
| created_at / updated_at | timestamptz | |
PK: (project_id, user_id). Unique-per-project owner via partial index.

**Backfill**: insert one `owner` row for every existing `projects.user_id`.

**Trigger**: on `INSERT` into `projects`, auto-insert `(project.id, project.user_id, 'owner')`.

`projects.user_id` stays as the creator/owner shortcut (don't break existing code).

---

## 2. Authorization helper

`public.project_role(_project uuid, _user uuid) returns project_role` — SECURITY DEFINER, reads `project_members`. Returns `null` if no membership.

`public.can_edit_project(_project uuid) returns boolean` — true if `project_role(_project, auth.uid())` in (`owner`,`editor`). Used by RLS and server fns.

This avoids recursive RLS (per the user-roles pattern in the rules).

---

## 3. RLS updates

Rewrite policies on `projects`, `runs`, `artifacts`, `artifact_versions`, `run_events`, and the new `project_stage_snapshots` (see §5) so:

- **SELECT**: any member (owner/editor/viewer).
- **INSERT/UPDATE/DELETE**: `can_edit_project(project_id)` → owner+editor only.
- Existing "own X" policies are dropped and replaced with member-scoped versions.
- GRANTs unchanged (authenticated + service_role).

`project_members` itself: members can SELECT their project's roster; only owners can INSERT/UPDATE/DELETE rows (enforced via `project_role(...) = 'owner'`).

---

## 4. Server-fn enforcement

In `src/lib/projects.functions.ts`:

- Add a small helper `assertCanEdit(supabase, projectId)` that calls the `can_edit_project` RPC and throws `Error("Forbidden: editor role required")` on false.
- Call it at the top of `reassignStage` and `rerunStage` handlers.
- Belt-and-braces with RLS (RLS is the real gate; this gives a clean error message instead of a generic 401/permission error).

No changes to `executeProject`, `createProject` — owner only by table design.

---

## 5. Stage history + downstream invalidation

New table `project_stage_snapshots`:

| column | type |
|---|---|
| id uuid PK | |
| project_id uuid | |
| stage text | |
| run_snapshot jsonb | (copy of the `runs` row at rerun time) |
| artifacts_snapshot jsonb | (array of artifacts for this stage+tab) |
| agent text | (agent at time of snapshot) |
| triggered_by uuid | auth.users |
| reason text | `'rerun'` for now |
| created_at timestamptz | |

**Rerun flow change** in `rerunStage`:

1. `assertCanEdit`.
2. Snapshot current `runs` row + matching `artifacts` (and the latest `artifact_versions` entries) for that stage into `project_stage_snapshots`. Keeps upstream-as-was record without mutating older data.
3. Determine **downstream stages** using the existing `STAGE_AGENT` ordering in `src/lib/agents.ts` — define `STAGE_ORDER` (ingest → research → strategy → architecture → code → qa → deployment, matching what's already produced).
4. For each downstream stage with an existing run: mark `runs.status = 'stale'` (new enum value) and log a `stage.invalidated` event. Do NOT delete artifacts — they remain visible but flagged stale in the UI.
5. Re-execute the requested stage using the currently assigned agent (existing logic).
6. After successful rerun, leave downstream stages as `stale` so the user can choose to rerun them too (don't cascade-execute — keeps cost & control predictable).

Add `'stale'` to the `project_status` enum (used by `runs.status`). Update `useProjectRealtime` channel to also watch `project_stage_snapshots`.

---

## 6. UI changes (presentation only)

- **`StageControls`**: read effective role for the project via a small `getMyProjectRole` server fn (cached in TanStack Query). Hide `Reassign` and `Rerun` buttons when role is `viewer`; show a tooltip "Read-only access" instead.
- **Stale badge**: in the right-side execution status panel and the workspace tabs, show a small "Stale — upstream changed" badge on any stage whose `runs.status = 'stale'`.
- **History drawer**: new component `StageHistory.tsx` opened from a clock icon in `StageControls`, lists snapshots from `project_stage_snapshots` with timestamp, who triggered, prior agent, and a "View snapshot" action that renders the snapshotted artifact in a read-only `ArtifactViewer`.
- **Members panel** (minimal, scoped to this slice): a new `/projects/$id` tab "Access" lets the owner add a member by email (looks up `auth.users` via a server fn) and pick `editor` / `viewer`. Owner-only UI. No invite emails yet — direct add by existing user.

---

## 7. Files touched

**New**
- `supabase/migrations/<timestamp>_project_members_and_stage_history.sql` (table, enum, trigger, backfill, RPCs, RLS rewrites)
- `src/lib/members.functions.ts` (`getMyProjectRole`, `listMembers`, `addMember`, `updateMemberRole`, `removeMember`)
- `src/components/StageHistory.tsx`
- `src/components/MembersPanel.tsx`

**Edited**
- `src/lib/projects.functions.ts` (`assertCanEdit`, snapshot + downstream invalidation in `rerunStage`, role check in `reassignStage`)
- `src/lib/agents.ts` (export `STAGE_ORDER`)
- `src/components/StageControls.tsx` (role gate, history button)
- `src/routes/_authenticated/projects.$id.tsx` (Access tab, stale badges, wire `StageHistory`)
- `src/hooks/useProjectRealtime.ts` (subscribe to `project_stage_snapshots`)
- `src/integrations/supabase/types.ts` (regenerated after migration)

---

## 8. Out of scope (documented as v6 follow-ups)

- Global admin/super-admin role.
- Invite-by-email for non-existing users.
- Automatic cascade rerun of downstream stales.
- Audit-log UI for membership changes (events are recorded but not surfaced).