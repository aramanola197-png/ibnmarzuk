import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { chatComplete } from "./ai-gateway.server";

const CreateInput = z.object({
  title: z.string().min(1).max(200).optional(),
  type: z.enum(["bounty", "hackathon", "client", "startup", "content", "code", "auto"]).default("auto"),
  input_kind: z.enum(["text", "url", "pdf", "docx", "image", "github", "brief"]).default("text"),
  input_payload: z.string().min(1).max(20000),
});

export const createProject = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => CreateInput.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const title = data.title?.trim() || data.input_payload.slice(0, 80);
    const { data: project, error } = await supabase
      .from("projects")
      .insert({
        user_id: userId,
        title,
        type: data.type,
        input_kind: data.input_kind,
        input_payload: data.input_payload,
        status: "pending",
      })
      .select()
      .single();
    if (error) throw new Error(error.message);
    return { id: project.id };
  });

export const listProjects = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase } = context;
    const { data, error } = await supabase
      .from("projects")
      .select("id,title,type,status,created_at")
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) throw new Error(error.message);
    return data ?? [];
  });

export const getProject = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const [{ data: project, error: pErr }, { data: runs }, { data: artifacts }] = await Promise.all([
      supabase.from("projects").select("*").eq("id", data.id).single(),
      supabase.from("runs").select("*").eq("project_id", data.id).order("created_at"),
      supabase.from("artifacts").select("*").eq("project_id", data.id).order("created_at"),
    ]);
    if (pErr) throw new Error(pErr.message);
    return { project, runs: runs ?? [], artifacts: artifacts ?? [] };
  });

const STAGES = ["ingest", "research", "strategy", "code", "content", "audit"] as const;
type Stage = (typeof STAGES)[number];

const STAGE_PROMPTS: Record<Exclude<Stage, "ingest">, { tab: string; kind: string; title: string; system: string }> = {
  research: {
    tab: "Research",
    kind: "research_report",
    title: "Research Report",
    system:
      "You are APEX OS Research. Produce a tight, execution-ready research brief in Markdown with these sections: ## Context, ## Market Signals, ## Competitors (table), ## Opportunities, ## Risks, ## Recommended Angle. Be specific and concrete. No filler.",
  },
  strategy: {
    tab: "Strategy",
    kind: "strategy",
    title: "Winning Strategy",
    system:
      "You are APEX OS Strategy. Output a Markdown strategy brief: ## Positioning, ## Winning Approach (3-step), ## Differentiators, ## Execution Priorities (ranked), ## Success Metrics. Sharp and opinionated.",
  },
  code: {
    tab: "Development",
    kind: "architecture",
    title: "Technical Plan",
    system:
      "You are APEX OS Code Engine. Produce a Markdown technical plan: ## PRD Summary, ## Stack, ## Architecture (text diagram inside ```text fences), ## File Tree, ## Key Modules, ## Deployment. Concrete and ready to implement.",
  },
  content: {
    tab: "Content",
    kind: "content_pack",
    title: "Content Pack",
    system:
      "You are APEX OS Content. Produce Markdown with: ## README, ## Launch Thread (8 tweets), ## Short Article (300 words), ## Submission Pitch (150 words). Tight, no fluff.",
  },
  audit: {
    tab: "Submission",
    kind: "audit",
    title: "Quality & Risk Audit",
    system:
      "You are APEX OS Audit. Produce: ## Quality Score (0-100, justified), ## Risks, ## Gaps, ## Fixes (actionable list), ## Submission Checklist. Be ruthless.",
  },
};

export const executeProject = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { data: project, error } = await supabase
      .from("projects")
      .select("*")
      .eq("id", data.id)
      .single();
    if (error || !project) throw new Error(error?.message ?? "Project not found");

    // mark project running, seed runs
    await supabase.from("projects").update({ status: "running" }).eq("id", project.id);
    await supabase.from("runs").delete().eq("project_id", project.id);
    await supabase.from("artifacts").delete().eq("project_id", project.id);
    await supabase.from("runs").insert(
      STAGES.map((s) => ({ project_id: project.id, stage: s, status: "pending" as const })),
    );

    const ctx = `Project type: ${project.type}\nInput kind: ${project.input_kind}\nInput:\n${project.input_payload}`;

    // Ingest is synthetic (we already have the input)
    await supabase.from("runs").update({ status: "complete", started_at: new Date().toISOString(), finished_at: new Date().toISOString() }).eq("project_id", project.id).eq("stage", "ingest");

    for (const stage of STAGES.filter((s) => s !== "ingest") as Exclude<Stage, "ingest">[]) {
      await supabase.from("runs").update({ status: "running", started_at: new Date().toISOString() }).eq("project_id", project.id).eq("stage", stage);
      try {
        const spec = STAGE_PROMPTS[stage];
        const content = await chatComplete({
          messages: [
            { role: "system", content: spec.system },
            { role: "user", content: ctx },
          ],
        });
        await supabase.from("artifacts").insert({
          project_id: project.id,
          tab: spec.tab,
          kind: spec.kind,
          title: spec.title,
          content_md: content,
        });
        await supabase.from("runs").update({ status: "complete", finished_at: new Date().toISOString() }).eq("project_id", project.id).eq("stage", stage);
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        await supabase.from("runs").update({ status: "failed", finished_at: new Date().toISOString(), error: msg }).eq("project_id", project.id).eq("stage", stage);
        await supabase.from("projects").update({ status: "failed" }).eq("id", project.id);
        return { ok: false, error: msg };
      }
    }

    await supabase.from("projects").update({ status: "complete" }).eq("id", project.id);
    return { ok: true };
  });
