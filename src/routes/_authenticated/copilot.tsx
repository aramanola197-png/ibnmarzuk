import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { getDailyBriefing } from "@/lib/copilot.functions";
import { Button } from "@/components/ui/button";
import { Compass, RefreshCw } from "lucide-react";
import { ArtifactViewer } from "@/components/ArtifactViewer";

export const Route = createFileRoute("/_authenticated/copilot")({
  head: () => ({ meta: [{ title: "Copilot — APEX OS" }] }),
  component: CopilotPage,
});

function CopilotPage() {
  const fetchBriefing = useServerFn(getDailyBriefing);
  const [briefing, setBriefing] = useState<string>("");
  const [counts, setCounts] = useState<{ projects: number; running: number; opportunities: number; memories: number } | null>(null);
  const [generatedAt, setGeneratedAt] = useState<string | null>(null);

  const m = useMutation({
    mutationFn: () => fetchBriefing(),
    onSuccess: (r) => {
      setBriefing(r.briefing);
      setCounts(r.counts);
      setGeneratedAt(r.generated_at);
    },
  });

  useEffect(() => {
    m.mutate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="flex items-start justify-between mb-6">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Compass className="size-5 text-primary" />
            <h1 className="text-xl font-semibold">Copilot</h1>
          </div>
          <p className="text-sm text-muted-foreground">
            Your AI Chief of Staff. Synthesizes your projects, opportunities, and memory into today's priorities.
          </p>
        </div>
        <Button onClick={() => m.mutate()} disabled={m.isPending}>
          <RefreshCw className={`size-4 mr-1.5 ${m.isPending ? "animate-spin" : ""}`} />
          {m.isPending ? "Thinking…" : "Regenerate briefing"}
        </Button>
      </div>

      {counts && (
        <div className="grid grid-cols-4 gap-3 mb-6">
          <Stat label="Projects" value={counts.projects} />
          <Stat label="Running" value={counts.running} accent />
          <Stat label="Opportunities" value={counts.opportunities} />
          <Stat label="Memories" value={counts.memories} />
        </div>
      )}

      {m.isPending && !briefing ? (
        <div className="rounded-xl border border-dashed border-border p-12 text-center font-mono text-xs text-muted-foreground">
          // synthesizing today's briefing…
        </div>
      ) : briefing ? (
        <>
          <ArtifactViewer title="Today's Briefing" kind="briefing" content={briefing} />
          {generatedAt && (
            <p className="text-[10px] font-mono text-muted-foreground mt-3">
              // generated {new Date(generatedAt).toLocaleString()}
            </p>
          )}
        </>
      ) : null}
    </div>
  );
}

function Stat({ label, value, accent }: { label: string; value: number; accent?: boolean }) {
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <div className="font-mono text-[10px] uppercase text-muted-foreground">{label}</div>
      <div className={`text-2xl font-semibold mt-1 ${accent ? "text-primary" : ""}`}>{value}</div>
    </div>
  );
}
