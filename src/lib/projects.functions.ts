import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { chatStream, chatComplete } from "./ai-gateway.server";
import { fetchGithubBundle, bundleToMarkdown, parseGithubUrl } from "./github.server";
import { STAGE_AGENT, AGENT_BY_ID, downstreamStages, type AgentId, type StageId } from "./agents";

const AGENT_IDS = Object.keys(AGENT_BY_ID) as AgentId[];

type AnySupabase = {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  from: (table: string) => any;
};
async function logEvent(
  supabase: AnySupabase,
  projectId: string,
  stage: string,
  agent: string | null,
  event: string,
  message?: string,
) {
  try {
    await supabase.from("run_events").insert({
      project_id: projectId,
      stage,
      agent,
      event,
      message: message ?? null,
    });
  } catch {
    // non-fatal
  }
}

async function audit(
  supabase: AnySupabase,
  projectId: string,
  actorId: string | null,
  eventType: string,
  payload: Record<string, unknown> = {},
  runId: string | null = null,
) {
  try {
    await supabase.from("execution_audit_logs").insert({
      project_id: projectId,
      run_id: runId,
      actor_id: actorId,
      event_type: eventType,
      payload,
    });
  } catch {
    // non-fatal
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function assertCan(supabase: any, fn: string, projectId: string, msg: string) {
  const { data, error } = await supabase.rpc(fn, { _project: projectId });
  if (error) throw new Error(error.message);
  if (!data) throw new Error(msg);
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function assertCanEdit(supabase: any, projectId: string) {
  return assertCan(supabase, "can_edit_project", projectId, "Forbidden: editor or owner role required for this project.");
}


const CreateInput = z.object({
  title: z.string().min(1).max(200).optional(),
  type: z.enum(["bounty", "hackathon", "client", "startup", "content", "code", "auto"]).default("auto"),
  mode: z.enum(["planning", "build"]).default("planning"),
  input_kind: z.enum(["text", "url", "pdf", "docx", "image", "github", "brief", "upload"]).default("text"),
  input_payload: z.string().min(1).max(20000),
  upload_ids: z.array(z.string().uuid()).max(5).optional(),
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
        mode: data.mode,
        input_kind: data.input_kind,
        input_payload: data.input_payload,
        status: "pending",
      })
      .select()
      .single();
    if (error) throw new Error(error.message);

    // Link uploads to project
    if (data.upload_ids?.length) {
      await supabase
        .from("uploads")
        .update({ project_id: project.id })
        .in("id", data.upload_ids)
        .eq("user_id", userId);
    }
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
    const [
      { data: project, error: pErr },
      { data: runs },
      { data: artifacts },
      { data: versions },
      { data: events },
      { data: snapshots },
      { data: myRole },
    ] = await Promise.all([
      supabase.from("projects").select("*").eq("id", data.id).single(),
      supabase.from("runs").select("*").eq("project_id", data.id).order("created_at"),
      supabase.from("artifacts").select("*").eq("project_id", data.id).order("created_at"),
      supabase
        .from("artifact_versions")
        .select("id,tab,kind,title,version,source,created_at")
        .eq("project_id", data.id)
        .order("version", { ascending: false }),
      (supabase as unknown as AnySupabase)
        .from("run_events")
        .select("id,stage,agent,event,message,created_at")
        .eq("project_id", data.id)
        .order("created_at", { ascending: false })
        .limit(500),
      (supabase as unknown as AnySupabase)
        .from("project_stage_snapshots")
        .select("id,stage,agent,triggered_by,reason,created_at")
        .eq("project_id", data.id)
        .order("created_at", { ascending: false })
        .limit(200),
      supabase.rpc("my_project_role", { _project: data.id }),
    ]);
    if (pErr) throw new Error(pErr.message);
    return {
      project,
      runs: runs ?? [],
      artifacts: artifacts ?? [],
      versions: versions ?? [],
      events: events ?? [],
      snapshots: snapshots ?? [],
      my_role: (myRole ?? null) as "owner" | "editor" | "viewer" | null,
    };
  });

export const getArtifactVersion = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { data: row, error } = await supabase
      .from("artifact_versions")
      .select("*")
      .eq("id", data.id)
      .single();
    if (error) throw new Error(error.message);
    return row;
  });

export const restoreArtifactVersion = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ version_id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { data: version, error: vErr } = await supabase
      .from("artifact_versions")
      .select("*")
      .eq("id", data.version_id)
      .single();
    if (vErr || !version) throw new Error(vErr?.message ?? "Version not found");

    const { data: current } = await supabase
      .from("artifacts")
      .select("project_id,tab,kind,title,content_md,content_json")
      .eq("project_id", version.project_id)
      .eq("tab", version.tab)
      .eq("kind", version.kind)
      .maybeSingle();

    const { data: maxRows } = await supabase
      .from("artifact_versions")
      .select("version")
      .eq("project_id", version.project_id)
      .eq("tab", version.tab)
      .eq("kind", version.kind)
      .order("version", { ascending: false })
      .limit(1);
    const nextV = ((maxRows?.[0]?.version ?? 0) as number) + 1;

    if (current && ((current.content_md && current.content_md.trim().length > 0) || current.content_json)) {
      await supabase.from("artifact_versions").insert({
        project_id: current.project_id,
        tab: current.tab,
        kind: current.kind,
        title: current.title,
        content_md: current.content_md,
        content_json: current.content_json,
        version: nextV,
        source: "pre-restore",
      });
    }

    await supabase.from("artifacts").upsert(
      {
        project_id: version.project_id,
        tab: version.tab,
        kind: version.kind,
        title: version.title,
        content_md: version.content_md,
        content_json: version.content_json,
      },
      { onConflict: "project_id,tab,kind" },
    );

    return { ok: true };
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

    // Snapshot existing artifacts into version history before clearing
    const { data: existing } = await supabase
      .from("artifacts")
      .select("project_id,tab,kind,title,content_md,content_json")
      .eq("project_id", project.id);
    if (existing && existing.length) {
      // Determine next version per (tab,kind)
      const { data: maxRows } = await supabase
        .from("artifact_versions")
        .select("tab,kind,version")
        .eq("project_id", project.id);
      const nextV = new Map<string, number>();
      (maxRows ?? []).forEach((r) => {
        const k = `${r.tab}::${r.kind}`;
        nextV.set(k, Math.max(nextV.get(k) ?? 0, r.version));
      });
      const snapshots = existing
        .filter((a) => (a.content_md && a.content_md.trim().length > 0) || a.content_json)
        .map((a) => {
          const k = `${a.tab}::${a.kind}`;
          const v = (nextV.get(k) ?? 0) + 1;
          nextV.set(k, v);
          return {
            project_id: a.project_id,
            tab: a.tab,
            kind: a.kind,
            title: a.title,
            content_md: a.content_md,
            content_json: a.content_json,
            version: v,
            source: "re-execute",
          };
        });
      if (snapshots.length) {
        await supabase.from("artifact_versions").insert(snapshots);
      }
    }

    // Reset
    const mode = (project.mode ?? "planning") as "planning" | "build";
    const activeStages: Stage[] =
      mode === "build"
        ? (STAGES as readonly Stage[]).slice()
        : (["ingest", "research", "strategy", "content", "audit"] as Stage[]);

    await supabase.from("projects").update({ status: "running" }).eq("id", project.id);
    await supabase.from("runs").delete().eq("project_id", project.id);
    await supabase.from("artifacts").delete().eq("project_id", project.id);
    await supabase.from("runs").insert(
      activeStages.map((s) => ({
        project_id: project.id,
        stage: s,
        status: "pending" as const,
        agent: STAGE_AGENT[s],
      })),
    );


    // --- INGEST ---
    await supabase.from("runs").update({
      status: "running", started_at: new Date().toISOString(),
    }).eq("project_id", project.id).eq("stage", "ingest");
    await logEvent(supabase, project.id, "ingest", STAGE_AGENT.ingest, "stage_started", "Pipeline started");

    let ingestContext = `Input:\n${project.input_payload}`;
    let ingestMd = `# Ingest\n\n**Type:** ${project.type} · **Source:** ${project.input_kind}\n\n## Raw Input\n\n${project.input_payload}\n`;

    try {
      // GitHub ingest
      if (project.input_kind === "github" || parseGithubUrl(project.input_payload)) {
        const url = parseGithubUrl(project.input_payload) ? project.input_payload : "";
        if (url) {
          const bundle = await fetchGithubBundle(url);
          const md = bundleToMarkdown(bundle);
          ingestMd = md;
          ingestContext = `GitHub repo ${bundle.owner}/${bundle.repo} (${bundle.language}, ${bundle.stars}★)\n\nDescription: ${bundle.description ?? "n/a"}\n\nREADME:\n${bundle.readme.slice(0, 8000)}\n\nFile tree (first 60):\n${bundle.tree.slice(0, 60).join("\n")}\n\nKey files:\n${bundle.files
            .map((f) => `--- ${f.path} ---\n${f.content.slice(0, 3000)}`)
            .join("\n\n")}`;
        }
      }

      // Upload ingest
      const { data: uploads } = await supabase
        .from("uploads")
        .select("original_name,mime,extracted_text")
        .eq("project_id", project.id);
      if (uploads && uploads.length) {
        const uploadSections = uploads
          .map(
            (u) =>
              `### \`${u.original_name}\` (${u.mime})\n\n${(u.extracted_text ?? "").slice(0, 8000) || "_no text extracted_"}`,
          )
          .join("\n\n");
        ingestMd += `\n\n## Uploaded Documents\n\n${uploadSections}`;
        ingestContext += `\n\nUploaded documents:\n${uploads
          .map((u) => `--- ${u.original_name} ---\n${(u.extracted_text ?? "").slice(0, 6000)}`)
          .join("\n\n")}`;
      }

      await supabase.from("artifacts").upsert({
        project_id: project.id,
        tab: "Research",
        kind: "ingest",
        title: "Source Ingest",
        content_md: ingestMd,
      }, { onConflict: "project_id,tab,kind" });

      await supabase.from("runs").update({
        status: "complete", finished_at: new Date().toISOString(),
      }).eq("project_id", project.id).eq("stage", "ingest");
      await logEvent(supabase, project.id, "ingest", STAGE_AGENT.ingest, "stage_completed");
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      await supabase.from("runs").update({
        status: "failed", finished_at: new Date().toISOString(), error: msg,
      }).eq("project_id", project.id).eq("stage", "ingest");
      await logEvent(supabase, project.id, "ingest", STAGE_AGENT.ingest, "stage_failed", msg.slice(0, 500));
      await supabase.from("projects").update({ status: "failed" }).eq("id", project.id);
      return { ok: false, error: msg };
    }

    const baseCtx = `Project type: ${project.type}\n\n${ingestContext}`;

    // --- AI STAGES (streaming) ---
    for (const stage of activeStages.filter((s) => s !== "ingest") as Exclude<Stage, "ingest">[]) {
      await supabase.from("runs").update({
        status: "running", started_at: new Date().toISOString(),
      }).eq("project_id", project.id).eq("stage", stage);
      const { data: runRow } = await supabase
        .from("runs")
        .select("agent")
        .eq("project_id", project.id)
        .eq("stage", stage)
        .maybeSingle();
      const stageAgent = (runRow?.agent ?? STAGE_AGENT[stage]) as string;
      await logEvent(supabase, project.id, stage, stageAgent, "stage_started");

      try {
        const spec = STAGE_PROMPTS[stage];

        // Seed empty artifact for streaming target
        await supabase.from("artifacts").upsert({
          project_id: project.id,
          tab: spec.tab,
          kind: spec.kind,
          title: spec.title,
          content_md: "",
        }, { onConflict: "project_id,tab,kind" });

        let lastWrite = 0;
        let lastLen = 0;
        const content = await chatStream({
          messages: [
            { role: "system", content: spec.system },
            { role: "user", content: baseCtx },
          ],
          onDelta: async (_chunk, full) => {
            const now = Date.now();
            if (now - lastWrite > 500 || full.length - lastLen > 200) {
              lastWrite = now;
              lastLen = full.length;
              await supabase
                .from("artifacts")
                .update({ content_md: full })
                .eq("project_id", project.id)
                .eq("tab", spec.tab)
                .eq("kind", spec.kind);
            }
          },
        });

        await supabase
          .from("artifacts")
          .update({ content_md: content })
          .eq("project_id", project.id)
          .eq("tab", spec.tab)
          .eq("kind", spec.kind);

        // BUILD MODE: after architecture is drafted, generate a real file tree
        if (mode === "build" && stage === "code") {
          try {
            const fileTreeJson = await chatComplete({
              messages: [
                {
                  role: "system",
                  content:
                    "You are APEX OS Software Engineer. Output ONLY valid JSON matching this schema: { \"name\": string, \"description\": string, \"files\": [{ \"path\": string, \"content\": string, \"language\": string }] }. Produce a complete, Vercel-deployable project (Next.js App Router preferred, TypeScript, Tailwind). Include package.json, README.md, .gitignore, next.config.js, tsconfig.json, tailwind.config.ts, postcss.config.js, app/layout.tsx, app/page.tsx, app/globals.css, and any other files the architecture demands. Each file must be production-quality and complete (no TODO/placeholder). 8-25 files. Path uses POSIX forward slashes, no leading slash.",
                },
                {
                  role: "user",
                  content: `Architecture plan:\n\n${content.slice(0, 12000)}\n\nProject brief:\n${project.input_payload.slice(0, 3000)}`,
                },
              ],
              response_format: { type: "json_object" },
              temperature: 0.3,
            });
            let parsed: { name?: string; description?: string; files?: Array<{ path: string; content: string; language?: string }> } = {};
            try {
              parsed = JSON.parse(fileTreeJson);
            } catch {
              // try to extract JSON
              const m = fileTreeJson.match(/\{[\s\S]*\}/);
              if (m) parsed = JSON.parse(m[0]);
            }
            const files = (parsed.files ?? []).filter((f) => f && typeof f.path === "string" && typeof f.content === "string");
            if (files.length) {
              await supabase.from("artifacts").upsert({
                project_id: project.id,
                tab: "Development",
                kind: "file_tree",
                title: parsed.name ? `${parsed.name} (file tree)` : "Generated Project",
                content_md: `\`\`\`text\n${files.map((f) => f.path).join("\n")}\n\`\`\``,
                content_json: { name: parsed.name ?? project.title, description: parsed.description ?? null, files },
              }, { onConflict: "project_id,tab,kind" });
            }
          } catch (e) {
            // non-fatal: keep architecture md, log warning in run
            const msg = e instanceof Error ? e.message : String(e);
            await supabase.from("runs").update({ error: `file_tree: ${msg.slice(0, 240)}` })
              .eq("project_id", project.id).eq("stage", "code");
          }
        }

        await supabase.from("runs").update({
          status: "complete", finished_at: new Date().toISOString(),
        }).eq("project_id", project.id).eq("stage", stage);
        await logEvent(supabase, project.id, stage, stageAgent, "stage_completed");
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        await supabase.from("runs").update({
          status: "failed", finished_at: new Date().toISOString(), error: msg,
        }).eq("project_id", project.id).eq("stage", stage);
        await logEvent(supabase, project.id, stage, stageAgent, "stage_failed", msg.slice(0, 500));
        await supabase.from("projects").update({ status: "failed" }).eq("id", project.id);
        return { ok: false, error: msg };
      }
    }

    await supabase.from("projects").update({ status: "complete" }).eq("id", project.id);

    // Auto-capture project summary into Memory Engine (best-effort)
    try {
      const { data: arts } = await supabase
        .from("artifacts")
        .select("tab,title,content_md")
        .eq("project_id", project.id);
      const ctx = (arts ?? [])
        .map((a) => `### ${a.tab} / ${a.title}\n\n${(a.content_md ?? "").slice(0, 1500)}`)
        .join("\n\n");
      const summary = await chatStream({
        messages: [
          {
            role: "system",
            content:
              "Compact this APEX OS execution into a durable memory entry. Output Markdown with: ## What it was, ## Decisions, ## Reusable assets, ## Lessons, ## Status. <=220 words.",
          },
          { role: "user", content: `Project: ${project.title} (${project.type})\nInput: ${project.input_payload.slice(0, 800)}\n\n${ctx.slice(0, 10000)}` },
        ],
        onDelta: () => {},
      });
      await supabase.from("memories").insert({
        user_id: project.user_id,
        kind: "project_summary",
        title: project.title.slice(0, 200),
        content: summary,
        tags: [project.type, project.input_kind],
        source_project_id: project.id,
      });
    } catch {
      // non-fatal
    }

    return { ok: true };
  });

// ============================================================================
// Manual reassign + rerun a single stage
// ============================================================================

export const reassignStage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        project_id: z.string().uuid(),
        stage: z.enum(STAGES),
        agent: z.enum(AGENT_IDS as [AgentId, ...AgentId[]]),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    await assertCanEdit(supabase, data.project_id);
    const { data: run } = await supabase
      .from("runs")
      .select("agent")
      .eq("project_id", data.project_id)
      .eq("stage", data.stage)
      .maybeSingle();
    const prev = run?.agent ?? null;
    const { error } = await supabase
      .from("runs")
      .update({ agent: data.agent })
      .eq("project_id", data.project_id)
      .eq("stage", data.stage);
    if (error) throw new Error(error.message);
    await supabase.from("project_agent_assignments").insert({
      project_id: data.project_id,
      stage: data.stage,
      old_agent: prev,
      new_agent: data.agent,
      reason: "manual_reassign",
      changed_by: userId,
    });
    await audit(supabase, data.project_id, userId, "agent_reassigned", {
      stage: data.stage,
      old_agent: prev,
      new_agent: data.agent,
    });
    await logEvent(
      supabase,
      data.project_id,
      data.stage,
      data.agent,
      "stage_reassigned",
      `Reassigned from ${prev ?? "none"} to ${data.agent}`,
    );
    return { ok: true };
  });

export const rerunStage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ project_id: z.string().uuid(), stage: z.enum(STAGES) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    await assertCanEdit(supabase, data.project_id);
    await audit(supabase, data.project_id, userId, "stage_rerun_started", { stage: data.stage });
    const { data: project, error: pErr } = await supabase
      .from("projects")
      .select("*")
      .eq("id", data.project_id)
      .single();
    if (pErr || !project) throw new Error(pErr?.message ?? "Project not found");


    const stage = data.stage as Stage;

    // Look up current agent for this stage
    const { data: runRow } = await supabase
      .from("runs")
      .select("agent")
      .eq("project_id", project.id)
      .eq("stage", stage)
      .maybeSingle();
    const stageAgent = (runRow?.agent ?? STAGE_AGENT[stage]) as string;

    // Build baseCtx from existing ingest artifact (for AI stages)
    let baseCtx = `Project type: ${project.type}\n\nInput:\n${project.input_payload}`;
    const { data: ingestArt } = await supabase
      .from("artifacts")
      .select("content_md")
      .eq("project_id", project.id)
      .eq("tab", "Research")
      .eq("kind", "ingest")
      .maybeSingle();
    if (ingestArt?.content_md) {
      baseCtx = `Project type: ${project.type}\n\n${ingestArt.content_md.slice(0, 16000)}`;
    }

    // Snapshot existing artifact for this stage (if any) into version history
    let tabName: string | null = null;
    let kindName: string | null = null;
    if (stage !== "ingest") {
      const spec = STAGE_PROMPTS[stage as Exclude<Stage, "ingest">];
      tabName = spec.tab;
      kindName = spec.kind;
    } else {
      tabName = "Research";
      kindName = "ingest";
    }
    const { data: existing } = await supabase
      .from("artifacts")
      .select("project_id,tab,kind,title,content_md,content_json")
      .eq("project_id", project.id)
      .eq("tab", tabName)
      .eq("kind", kindName)
      .maybeSingle();
    if (existing && ((existing.content_md && existing.content_md.trim().length > 0) || existing.content_json)) {
      const { data: maxRows } = await supabase
        .from("artifact_versions")
        .select("version")
        .eq("project_id", project.id)
        .eq("tab", tabName)
        .eq("kind", kindName)
        .order("version", { ascending: false })
        .limit(1);
      const nextV = ((maxRows?.[0]?.version ?? 0) as number) + 1;
      await supabase.from("artifact_versions").insert({
        project_id: project.id,
        tab: existing.tab,
        kind: existing.kind,
        title: existing.title,
        content_md: existing.content_md,
        content_json: existing.content_json,
        version: nextV,
        source: `rerun:${stage}`,
      });
    }

    // Persistent stage-history snapshot (separate from artifact_versions)
    const { data: latestVersion } = await supabase
      .from("artifact_versions")
      .select("id,version,source,created_at")
      .eq("project_id", project.id)
      .eq("tab", tabName)
      .eq("kind", kindName)
      .order("version", { ascending: false })
      .limit(1)
      .maybeSingle();
    await supabase.from("project_stage_snapshots").insert({
      project_id: project.id,
      stage,
      agent: stageAgent,
      triggered_by: userId,
      reason: "rerun",
      run_snapshot: runRow ?? null,
      artifact_snapshot: existing ?? null,
      version_snapshot: latestVersion ?? null,
    });

    // Invalidate downstream stages (mark as stale, don't cascade-execute)
    const downstream = downstreamStages(stage as StageId);
    if (downstream.length) {
      await supabase
        .from("runs")
        .update({ status: "stale" })
        .eq("project_id", project.id)
        .in("stage", downstream as unknown as ("audit" | "code" | "content" | "ingest" | "research" | "strategy")[])
        .in("status", ["complete", "failed"]);
      for (const ds of downstream) {
        await logEvent(supabase, project.id, ds, null, "stage_invalidated", `Upstream ${stage} rerun`);
      }
    }

    // Mark project running + stage running
    await supabase.from("projects").update({ status: "running" }).eq("id", project.id);
    await supabase.from("runs").update({
      status: "running",
      started_at: new Date().toISOString(),
      finished_at: null,
      error: null,
    }).eq("project_id", project.id).eq("stage", stage);
    await logEvent(supabase, project.id, stage, stageAgent, "stage_rerun_started", `Manual rerun by ${stageAgent}`);


    try {
      if (stage === "ingest") {
        // For ingest rerun, just refresh the ingest artifact from inputs
        let ingestMd = `# Ingest\n\n**Type:** ${project.type} · **Source:** ${project.input_kind}\n\n## Raw Input\n\n${project.input_payload}\n`;
        if (project.input_kind === "github" || parseGithubUrl(project.input_payload)) {
          const url = parseGithubUrl(project.input_payload) ? project.input_payload : "";
          if (url) {
            const bundle = await fetchGithubBundle(url);
            ingestMd = bundleToMarkdown(bundle);
          }
        }
        await supabase.from("artifacts").upsert({
          project_id: project.id,
          tab: "Research",
          kind: "ingest",
          title: "Source Ingest",
          content_md: ingestMd,
        }, { onConflict: "project_id,tab,kind" });
      } else {
        const spec = STAGE_PROMPTS[stage as Exclude<Stage, "ingest">];
        // Customize system prompt with the agent persona
        const agentProfile = AGENT_BY_ID[stageAgent as AgentId];
        const systemPrompt = agentProfile
          ? `${spec.system}\n\nYou are operating as the ${agentProfile.name} (${agentProfile.role}). Bring this specialist lens to the deliverable.`
          : spec.system;

        await supabase.from("artifacts").upsert({
          project_id: project.id,
          tab: spec.tab,
          kind: spec.kind,
          title: spec.title,
          content_md: "",
        }, { onConflict: "project_id,tab,kind" });

        let lastWrite = 0;
        let lastLen = 0;
        const content = await chatStream({
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: baseCtx },
          ],
          onDelta: async (_chunk, full) => {
            const now = Date.now();
            if (now - lastWrite > 500 || full.length - lastLen > 200) {
              lastWrite = now;
              lastLen = full.length;
              await supabase
                .from("artifacts")
                .update({ content_md: full })
                .eq("project_id", project.id)
                .eq("tab", spec.tab)
                .eq("kind", spec.kind);
            }
          },
        });
        await supabase
          .from("artifacts")
          .update({ content_md: content })
          .eq("project_id", project.id)
          .eq("tab", spec.tab)
          .eq("kind", spec.kind);
      }

      await supabase.from("runs").update({
        status: "complete",
        finished_at: new Date().toISOString(),
      }).eq("project_id", project.id).eq("stage", stage);
      await logEvent(supabase, project.id, stage, stageAgent, "stage_completed", "Rerun complete");

      // Metrics: count artifacts for this project, compute runtime from started_at.
      try {
        const { data: doneRun } = await supabase
          .from("runs")
          .select("id,started_at,finished_at")
          .eq("project_id", project.id)
          .eq("stage", stage)
          .maybeSingle();
        const startMs = doneRun?.started_at ? new Date(doneRun.started_at).getTime() : Date.now();
        const endMs = doneRun?.finished_at ? new Date(doneRun.finished_at).getTime() : Date.now();
        const runtimeSec = Math.max(0, Math.round((endMs - startMs) / 1000));
        const { count: artifactCount } = await supabase
          .from("artifacts")
          .select("id", { count: "exact", head: true })
          .eq("project_id", project.id);
        await supabase.from("execution_metrics").insert({
          project_id: project.id,
          run_id: doneRun?.id ?? null,
          agent_count: 1,
          artifact_count: artifactCount ?? 0,
          runtime_seconds: runtimeSec,
          tokens_used: 0,
          estimated_cost: 0,
          deployment_count: 0,
        });
      } catch {
        // non-fatal
      }
      await audit(supabase, project.id, userId, "stage_rerun_completed", { stage });

      // Recompute project status — complete if all runs complete, else running
      const { data: allRuns } = await supabase
        .from("runs")
        .select("status")
        .eq("project_id", project.id);
      const anyFailed = (allRuns ?? []).some((r) => r.status === "failed");
      const anyPendingOrRunning = (allRuns ?? []).some((r) => r.status === "pending" || r.status === "running");
      const nextStatus = anyFailed ? "failed" : anyPendingOrRunning ? "running" : "complete";
      await supabase.from("projects").update({ status: nextStatus }).eq("id", project.id);
      return { ok: true };

    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      await supabase.from("runs").update({
        status: "failed", finished_at: new Date().toISOString(), error: msg,
      }).eq("project_id", project.id).eq("stage", stage);
      await logEvent(supabase, project.id, stage, stageAgent, "stage_failed", msg.slice(0, 500));
      await supabase.from("projects").update({ status: "failed" }).eq("id", project.id);
      return { ok: false, error: msg };
    }
  });

// ============================================================================
// Audit logs, agent assignment history, execution metrics, snapshot restore
// ============================================================================

export const listAuditLogs = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({
      project_id: z.string().uuid(),
      limit: z.number().int().min(1).max(500).default(200),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { data: rows, error } = await supabase
      .from("execution_audit_logs")
      .select("id,event_type,actor_id,payload,run_id,created_at")
      .eq("project_id", data.project_id)
      .order("created_at", { ascending: false })
      .limit(data.limit);
    if (error) throw new Error(error.message);
    return { logs: rows ?? [] };
  });

export const listAgentAssignments = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({
      project_id: z.string().uuid(),
      stage: z.string().min(1).max(50).optional(),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let q: any = supabase
      .from("project_agent_assignments")
      .select("*")
      .eq("project_id", data.project_id)
      .order("created_at", { ascending: false })
      .limit(200);
    if (data.stage) q = q.eq("stage", data.stage);
    const { data: rows, error } = await q;
    if (error) throw new Error(error.message);
    return { assignments: rows ?? [] };
  });

export const listExecutionMetrics = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ project_id: z.string().uuid() }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { data: rows, error } = await supabase
      .from("execution_metrics")
      .select("*")
      .eq("project_id", data.project_id)
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) throw new Error(error.message);
    return { metrics: rows ?? [] };
  });

export const restoreStageSnapshot = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({
      project_id: z.string().uuid(),
      snapshot_id: z.string().uuid(),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    await assertCan(
      supabase,
      "has_project_role",
      data.project_id,
      "Only the project owner can restore a snapshot.",
    ).catch(async () => {
      // fall back: use direct rpc with role param
      const { data: ok, error } = await supabase.rpc("has_project_role", {
        _project: data.project_id,
        _user: userId,
        _role: "owner",
      });
      if (error) throw new Error(error.message);
      if (!ok) throw new Error("Only the project owner can restore a snapshot.");
    });

    const { data: snap, error: sErr } = await supabase
      .from("project_stage_snapshots")
      .select("*")
      .eq("id", data.snapshot_id)
      .eq("project_id", data.project_id)
      .single();
    if (sErr || !snap) throw new Error(sErr?.message ?? "Snapshot not found");

    await audit(supabase, data.project_id, userId, "snapshot_restore_started", {
      snapshot_id: snap.id,
      stage: snap.stage,
    });

    const stage = snap.stage as StageId;

    // Take a fresh snapshot of the current state before overwriting
    const tab = (snap.artifact_snapshot as { tab?: string } | null)?.tab ?? null;
    const kind = (snap.artifact_snapshot as { kind?: string } | null)?.kind ?? null;
    let currentArtifact: Record<string, unknown> | null = null;
    if (tab && kind) {
      const { data: cur } = await supabase
        .from("artifacts")
        .select("project_id,tab,kind,title,content_md,content_json")
        .eq("project_id", data.project_id)
        .eq("tab", tab)
        .eq("kind", kind)
        .maybeSingle();
      currentArtifact = cur ?? null;
    }
    const { data: curRun } = await supabase
      .from("runs")
      .select("*")
      .eq("project_id", data.project_id)
      .eq("stage", stage)
      .maybeSingle();

    await supabase.from("project_stage_snapshots").insert({
      project_id: data.project_id,
      stage,
      agent: curRun?.agent ?? null,
      triggered_by: userId,
      reason: "pre-restore",
      run_snapshot: curRun ?? null,
      artifact_snapshot: currentArtifact,
      version_snapshot: null,
    });

    // Write the snapshot artifact back
    const art = snap.artifact_snapshot as
      | { tab?: string; kind?: string; title?: string; content_md?: string | null; content_json?: unknown }
      | null;
    if (art && art.tab && art.kind) {
      await supabase.from("artifacts").upsert(
        {
          project_id: data.project_id,
          tab: art.tab,
          kind: art.kind,
          title: art.title ?? `${stage} (restored)`,
          content_md: art.content_md ?? null,
          content_json: art.content_json ?? null,
        },
        { onConflict: "project_id,tab,kind" },
      );
    }

    // Restore the run agent if present
    if (snap.agent) {
      await supabase
        .from("runs")
        .update({ agent: snap.agent, status: "complete", error: null })
        .eq("project_id", data.project_id)
        .eq("stage", stage);
    }

    // Mark downstream stages stale
    const downstream = downstreamStages(stage);
    if (downstream.length) {
      await supabase
        .from("runs")
        .update({ status: "stale" })
        .eq("project_id", data.project_id)
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        .in("stage", downstream as any)
        .in("status", ["complete", "failed"]);
      for (const ds of downstream) {
        await audit(supabase, data.project_id, userId, "stage_invalidated", {
          stage: ds,
          reason: "snapshot_restore",
          upstream: stage,
        });
      }
    }

    await audit(supabase, data.project_id, userId, "snapshot_restore_completed", {
      snapshot_id: snap.id,
      stage,
    });
    await logEvent(supabase, data.project_id, stage, snap.agent ?? null, "snapshot_restored", "Snapshot restored");
    return { ok: true };
  });
