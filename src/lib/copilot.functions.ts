import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { chatComplete } from "./ai-gateway.server";

export const getDailyBriefing = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase } = context;

    const [{ data: projects }, { data: opps }, { data: memories }] = await Promise.all([
      supabase
        .from("projects")
        .select("id,title,type,status,created_at")
        .order("created_at", { ascending: false })
        .limit(20),
      supabase
        .from("opportunities")
        .select("id,title,kind,score,reward_usd,deadline,status,url")
        .order("score", { ascending: false, nullsFirst: false })
        .limit(15),
      supabase
        .from("memories")
        .select("kind,title,content")
        .in("kind", ["preference", "brand", "style"])
        .order("pinned", { ascending: false })
        .limit(10),
    ]);

    const summary = {
      projects: projects ?? [],
      opportunities: opps ?? [],
      memories: memories ?? [],
    };

    const projLines = summary.projects
      .map((p) => `- [${p.status}] ${p.title} (${p.type}) · created ${new Date(p.created_at).toLocaleDateString()}`)
      .join("\n") || "_none_";
    const oppLines = summary.opportunities
      .map(
        (o) =>
          `- [${o.status}] (${o.kind}, score=${o.score ?? "?"}, $${o.reward_usd ?? "?"}, deadline ${o.deadline ?? "n/a"}) ${o.title}`,
      )
      .join("\n") || "_none — run Opportunity Hunter refresh_";
    const memLines = summary.memories
      .map((m) => `- [${m.kind}] ${m.title}: ${m.content.slice(0, 200)}`)
      .join("\n") || "_no stored preferences yet_";

    let briefing = "";
    try {
      briefing = await chatComplete({
        temperature: 0.3,
        messages: [
          {
            role: "system",
            content:
              "You are APEX OS Chief of Staff. Produce a sharp daily briefing in Markdown with these sections: ## Today's Top Priorities (3 ranked, each with WHY + ACTION), ## Stalled / Needs Attention, ## Top 3 Opportunities to Pursue (with one-line angle), ## Suggested Next Move. Be specific. Reference items by title. No filler.",
          },
          {
            role: "user",
            content: `# Projects\n${projLines}\n\n# Opportunities\n${oppLines}\n\n# User Profile\n${memLines}`,
          },
        ],
      });
    } catch (e) {
      briefing = `# Briefing unavailable\n\n${e instanceof Error ? e.message : "AI error"}`;
    }

    return {
      generated_at: new Date().toISOString(),
      briefing,
      counts: {
        projects: summary.projects.length,
        running: summary.projects.filter((p) => p.status === "running").length,
        opportunities: summary.opportunities.length,
        memories: summary.memories.length,
      },
    };
  });
