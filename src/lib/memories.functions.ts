import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { chatComplete } from "./ai-gateway.server";

const MEMORY_KINDS = ["preference", "brand", "style", "project_summary", "repo", "note"] as const;

export const listMemories = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase } = context;
    const { data, error } = await supabase
      .from("memories")
      .select("*")
      .order("pinned", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(200);
    if (error) throw new Error(error.message);
    return data ?? [];
  });

export const createMemory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        kind: z.enum(MEMORY_KINDS),
        title: z.string().min(1).max(200),
        content: z.string().min(1).max(8000),
        tags: z.array(z.string().min(1).max(40)).max(10).optional(),
        pinned: z.boolean().optional(),
        source_project_id: z.string().uuid().optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: row, error } = await supabase
      .from("memories")
      .insert({
        user_id: userId,
        kind: data.kind,
        title: data.title,
        content: data.content,
        tags: data.tags ?? [],
        pinned: data.pinned ?? false,
        source_project_id: data.source_project_id ?? null,
      })
      .select()
      .single();
    if (error) throw new Error(error.message);
    return row;
  });

export const updateMemory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        title: z.string().min(1).max(200).optional(),
        content: z.string().min(1).max(8000).optional(),
        pinned: z.boolean().optional(),
        tags: z.array(z.string().min(1).max(40)).max(10).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { id, ...rest } = data;
    const { error } = await supabase.from("memories").update(rest).eq("id", id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deleteMemory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { error } = await supabase.from("memories").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Generate and persist a compact project summary after execution. */
export const captureProjectMemory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ project_id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const [{ data: project }, { data: artifacts }] = await Promise.all([
      supabase.from("projects").select("*").eq("id", data.project_id).single(),
      supabase
        .from("artifacts")
        .select("tab,kind,title,content_md")
        .eq("project_id", data.project_id),
    ]);
    if (!project) throw new Error("Project not found");

    const ctx = (artifacts ?? [])
      .map((a) => `### ${a.tab} / ${a.title}\n\n${(a.content_md ?? "").slice(0, 2000)}`)
      .join("\n\n");

    const content = await chatComplete({
      temperature: 0.2,
      messages: [
        {
          role: "system",
          content:
            "You compact an APEX OS execution into a durable memory. Output Markdown with: ## What it was (1 line), ## Decisions made (3-5 bullets), ## Reusable assets (links or names), ## Lessons learned (2-3 bullets), ## Status. ~250 words max.",
        },
        {
          role: "user",
          content: `Project: ${project.title} (${project.type})\nStatus: ${project.status}\nInput: ${project.input_payload.slice(0, 1000)}\n\nArtifacts:\n${ctx.slice(0, 12000)}`,
        },
      ],
    });

    const { data: row, error } = await supabase
      .from("memories")
      .insert({
        user_id: userId,
        kind: "project_summary",
        title: project.title.slice(0, 200),
        content,
        tags: [project.type, project.input_kind],
        source_project_id: project.id,
      })
      .select()
      .single();
    if (error) throw new Error(error.message);
    return row;
  });
