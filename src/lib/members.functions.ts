import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const ProjectId = z.object({ project_id: z.string().uuid() });

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function recordAudit(supabase: any, projectId: string, actorId: string | null, eventType: string, payload: Record<string, unknown>) {
  try {
    await supabase.from("execution_audit_logs").insert({
      project_id: projectId,
      actor_id: actorId,
      event_type: eventType,
      payload,
    });
  } catch {
    // non-fatal
  }
}

export const listMembers = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({
      project_id: z.string().uuid(),
      include_removed: z.boolean().default(false),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let q: any = supabase
      .from("project_members")
      .select("user_id, role, created_at, removed_at, removed_by")
      .eq("project_id", data.project_id)
      .order("created_at");
    if (!data.include_removed) q = q.is("removed_at", null);
    const { data: members, error } = await q;
    if (error) throw new Error(error.message);
    const ids = (members ?? []).map((m: { user_id: string }) => m.user_id);
    let profiles: { id: string; display_name: string | null; avatar_url: string | null }[] = [];
    if (ids.length) {
      const { data: ps } = await supabase
        .from("profiles")
        .select("id, display_name, avatar_url")
        .in("id", ids);
      profiles = ps ?? [];
    }
    return {
      members: (members ?? []).map((m: { user_id: string }) => ({
        ...m,
        profile: profiles.find((p) => p.id === m.user_id) ?? null,
      })),
    };
  });

export const addMember = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({
      project_id: z.string().uuid(),
      user_id: z.string().uuid(),
      role: z.enum(["editor", "viewer"]),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    // If a previously-removed row exists, reactivate it.
    const { data: existing } = await supabase
      .from("project_members")
      .select("project_id, user_id, removed_at")
      .eq("project_id", data.project_id)
      .eq("user_id", data.user_id)
      .maybeSingle();
    if (existing) {
      const { error } = await supabase
        .from("project_members")
        .update({
          role: data.role,
          removed_at: null,
          removed_by: null,
          updated_at: new Date().toISOString(),
        })
        .eq("project_id", data.project_id)
        .eq("user_id", data.user_id);
      if (error) throw new Error(error.message);
    } else {
      const { error } = await supabase.from("project_members").insert({
        project_id: data.project_id,
        user_id: data.user_id,
        role: data.role,
      });
      if (error) throw new Error(error.message);
    }
    await recordAudit(supabase, data.project_id, userId, "member_added", {
      user_id: data.user_id,
      role: data.role,
    });
    return { ok: true };
  });

export const updateMemberRole = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({
      project_id: z.string().uuid(),
      user_id: z.string().uuid(),
      role: z.enum(["editor", "viewer"]),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { error } = await supabase
      .from("project_members")
      .update({ role: data.role, updated_at: new Date().toISOString() })
      .eq("project_id", data.project_id)
      .eq("user_id", data.user_id)
      .is("removed_at", null);
    if (error) throw new Error(error.message);
    await recordAudit(supabase, data.project_id, userId, "member_role_changed", {
      user_id: data.user_id,
      role: data.role,
    });
    return { ok: true };
  });

// Soft delete: never hard-remove. Refuses to remove the last active owner.
export const removeMember = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ project_id: z.string().uuid(), user_id: z.string().uuid() }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;

    const { data: target } = await supabase
      .from("project_members")
      .select("role")
      .eq("project_id", data.project_id)
      .eq("user_id", data.user_id)
      .is("removed_at", null)
      .maybeSingle();
    if (!target) throw new Error("Member not found");

    if (target.role === "owner") {
      const { count } = await supabase
        .from("project_members")
        .select("user_id", { count: "exact", head: true })
        .eq("project_id", data.project_id)
        .eq("role", "owner")
        .is("removed_at", null);
      if ((count ?? 0) <= 1) {
        throw new Error("Cannot remove the last owner. Transfer ownership first.");
      }
    }

    const { error } = await supabase
      .from("project_members")
      .update({
        removed_at: new Date().toISOString(),
        removed_by: userId,
      })
      .eq("project_id", data.project_id)
      .eq("user_id", data.user_id);
    if (error) throw new Error(error.message);

    await recordAudit(supabase, data.project_id, userId, "member_removed", {
      user_id: data.user_id,
      previous_role: target.role,
    });
    return { ok: true };
  });

export const transferOwnership = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({
      project_id: z.string().uuid(),
      new_owner_id: z.string().uuid(),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;

    // Caller must currently be an owner.
    const { data: isOwner } = await supabase.rpc("has_project_role", {
      _project: data.project_id,
      _user: userId,
      _role: "owner",
    });
    if (!isOwner) throw new Error("Only the project owner can transfer ownership.");

    // New owner must be an active member.
    const { data: targetRow } = await supabase
      .from("project_members")
      .select("role")
      .eq("project_id", data.project_id)
      .eq("user_id", data.new_owner_id)
      .is("removed_at", null)
      .maybeSingle();
    if (!targetRow) throw new Error("Target user must already be a member of the project.");

    // Promote target, demote current owner to editor.
    const now = new Date().toISOString();
    const upd1 = await supabase
      .from("project_members")
      .update({ role: "owner", updated_at: now })
      .eq("project_id", data.project_id)
      .eq("user_id", data.new_owner_id);
    if (upd1.error) throw new Error(upd1.error.message);

    const upd2 = await supabase
      .from("project_members")
      .update({ role: "editor", updated_at: now })
      .eq("project_id", data.project_id)
      .eq("user_id", userId);
    if (upd2.error) throw new Error(upd2.error.message);

    await recordAudit(supabase, data.project_id, userId, "ownership_transferred", {
      new_owner_id: data.new_owner_id,
      previous_owner_id: userId,
    });
    return { ok: true };
  });

export const findUserByName = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ query: z.string().min(1).max(120) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { data: rows } = await supabase
      .from("profiles")
      .select("id, display_name, avatar_url")
      .ilike("display_name", `%${data.query}%`)
      .limit(10);
    return { results: rows ?? [] };
  });

export const listStageSnapshots = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ project_id: z.string().uuid(), stage: z.string().min(1).max(50) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { data: rows, error } = await supabase
      .from("project_stage_snapshots")
      .select("*")
      .eq("project_id", data.project_id)
      .eq("stage", data.stage)
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return { snapshots: rows ?? [] };
  });

// eslint-disable-next-line @typescript-eslint/no-unused-vars
const _projectIdSchema = ProjectId;
