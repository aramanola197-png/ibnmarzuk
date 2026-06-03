import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const ProjectId = z.object({ project_id: z.string().uuid() });

export const listMembers = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => ProjectId.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { data: members, error } = await supabase
      .from("project_members")
      .select("user_id, role, created_at")
      .eq("project_id", data.project_id)
      .order("created_at");
    if (error) throw new Error(error.message);
    const ids = (members ?? []).map((m) => m.user_id);
    let profiles: { id: string; display_name: string | null; avatar_url: string | null }[] = [];
    if (ids.length) {
      const { data: ps } = await supabase
        .from("profiles")
        .select("id, display_name, avatar_url")
        .in("id", ids);
      profiles = ps ?? [];
    }
    return {
      members: (members ?? []).map((m) => ({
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
    const { supabase } = context;
    const { error } = await supabase.from("project_members").insert({
      project_id: data.project_id,
      user_id: data.user_id,
      role: data.role,
    });
    if (error) throw new Error(error.message);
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
    const { supabase } = context;
    const { error } = await supabase
      .from("project_members")
      .update({ role: data.role, updated_at: new Date().toISOString() })
      .eq("project_id", data.project_id)
      .eq("user_id", data.user_id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const removeMember = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ project_id: z.string().uuid(), user_id: z.string().uuid() }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { error } = await supabase
      .from("project_members")
      .delete()
      .eq("project_id", data.project_id)
      .eq("user_id", data.user_id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// Find a user by exact display_name to invite. (No email lookup — auth.users
// is not exposed via Data API; profiles is the safe surface.)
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
