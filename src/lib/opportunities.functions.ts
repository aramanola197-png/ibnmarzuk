import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { chatComplete } from "./ai-gateway.server";
import { fetchAllOpportunities } from "./opportunities.server";

export const listOpportunities = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase } = context;
    const { data, error } = await supabase
      .from("opportunities")
      .select("*")
      .order("score", { ascending: false, nullsFirst: false })
      .order("deadline", { ascending: true, nullsFirst: false })
      .limit(100);
    if (error) throw new Error(error.message);
    return data ?? [];
  });

export const refreshOpportunities = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;

    const drafts = await fetchAllOpportunities();
    if (!drafts.length) {
      return { inserted: 0, scored: 0, error: "No upstream results — feeds may be rate-limited." };
    }

    // Load user memories for personalized scoring
    const { data: mems } = await supabase
      .from("memories")
      .select("kind,title,content")
      .eq("user_id", userId)
      .in("kind", ["preference", "brand", "style"])
      .limit(20);
    const profile =
      (mems ?? [])
        .map((m) => `[${m.kind}] ${m.title}: ${m.content.slice(0, 400)}`)
        .join("\n") || "No stored preferences yet.";

    // Upsert raw rows first (score/score_reason null)
    const rows = drafts.map((d) => ({
      user_id: userId,
      source: d.source,
      external_id: d.external_id,
      kind: d.kind,
      title: d.title.slice(0, 300),
      url: d.url,
      description: d.description?.slice(0, 4000) ?? null,
      reward_usd: d.reward_usd ?? null,
      deadline: d.deadline ? new Date(d.deadline).toISOString() : null,
      difficulty: d.difficulty ?? null,
      raw: JSON.parse(JSON.stringify(d.raw ?? null)) as never,
    }));

    const { error: upErr } = await supabase
      .from("opportunities")
      .upsert(rows, { onConflict: "user_id,source,external_id", ignoreDuplicates: false });
    if (upErr) throw new Error(upErr.message);

    // Pull back the ones that still need scoring (status='new' AND score is null)
    const { data: toScore } = await supabase
      .from("opportunities")
      .select("id,title,description,reward_usd,deadline,kind,source")
      .eq("user_id", userId)
      .is("score", null)
      .order("created_at", { ascending: false })
      .limit(30);

    let scoredCount = 0;
    if (toScore && toScore.length) {
      const batch = toScore.map((o, i) => ({
        idx: i,
        id: o.id,
        line: `[${i}] (${o.kind}, ${o.source}, $${o.reward_usd ?? "?"}, deadline ${o.deadline ?? "n/a"}) ${o.title} — ${(o.description ?? "").slice(0, 300)}`,
      }));
      try {
        const raw = await chatComplete({
          temperature: 0.2,
          response_format: { type: "json_object" },
          messages: [
            {
              role: "system",
              content:
                'You are APEX OS Opportunity Ranker. Score each opportunity 0-100 for THIS user based on reward, difficulty, success probability, time required, and fit with their profile. Output strict JSON: {"scores":[{"idx":number,"score":number,"reason":"<=120 chars"}]}',
            },
            {
              role: "user",
              content: `User profile:\n${profile}\n\nOpportunities:\n${batch.map((b) => b.line).join("\n")}`,
            },
          ],
        });
        const parsed = JSON.parse(raw) as { scores?: Array<{ idx: number; score: number; reason: string }> };
        for (const s of parsed.scores ?? []) {
          const row = batch[s.idx];
          if (!row) continue;
          await supabase
            .from("opportunities")
            .update({
              score: Math.max(0, Math.min(100, Math.round(s.score))),
              score_reason: s.reason.slice(0, 400),
            })
            .eq("id", row.id);
          scoredCount++;
        }
      } catch (e) {
        return { inserted: rows.length, scored: 0, error: e instanceof Error ? e.message : "Scoring failed" };
      }
    }

    return { inserted: rows.length, scored: scoredCount };
  });

export const updateOpportunityStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        status: z.enum(["new", "watching", "executing", "submitted", "won", "lost", "skipped"]),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { error } = await supabase
      .from("opportunities")
      .update({ status: data.status })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Convert an opportunity into an APEX project ready for execution. */
export const executeOpportunity = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: opp, error } = await supabase
      .from("opportunities")
      .select("*")
      .eq("id", data.id)
      .single();
    if (error || !opp) throw new Error(error?.message ?? "Opportunity not found");

    const type = opp.kind === "hackathon" ? "hackathon" : "bounty";
    const payload = `${opp.title}\n\nURL: ${opp.url}\nReward: ${opp.reward_usd ? `$${opp.reward_usd}` : "n/a"}\nDeadline: ${opp.deadline ?? "n/a"}\n\n${opp.description ?? ""}`.slice(0, 19000);

    const { data: project, error: pErr } = await supabase
      .from("projects")
      .insert({
        user_id: userId,
        title: opp.title.slice(0, 200),
        type,
        input_kind: "url",
        input_payload: payload,
        status: "pending",
      })
      .select()
      .single();
    if (pErr) throw new Error(pErr.message);

    await supabase
      .from("opportunities")
      .update({ status: "executing", project_id: project.id })
      .eq("id", opp.id);

    return { project_id: project.id };
  });
