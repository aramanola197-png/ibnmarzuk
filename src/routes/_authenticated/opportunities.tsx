import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  listOpportunities,
  refreshOpportunities,
  executeOpportunity,
  updateOpportunityStatus,
} from "@/lib/opportunities.functions";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Target, RefreshCw, ExternalLink, Zap, EyeOff } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/opportunities")({
  head: () => ({ meta: [{ title: "Opportunity Hunter — APEX OS" }] }),
  component: OpportunitiesPage,
});

function OpportunitiesPage() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const list = useServerFn(listOpportunities);
  const refresh = useServerFn(refreshOpportunities);
  const execute = useServerFn(executeOpportunity);
  const setStatus = useServerFn(updateOpportunityStatus);

  const { data = [], isLoading } = useQuery({ queryKey: ["opportunities"], queryFn: () => list() });

  const refreshM = useMutation({
    mutationFn: () => refresh(),
    onSuccess: (r) => {
      if (r.error) toast.error(r.error);
      else toast.success(`Ingested ${r.inserted} · scored ${r.scored}`);
      qc.invalidateQueries({ queryKey: ["opportunities"] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Refresh failed"),
  });

  const execM = useMutation({
    mutationFn: (id: string) => execute({ data: { id } }),
    onSuccess: (r) => {
      toast.success("Project created — executing");
      navigate({ to: "/projects/$id", params: { id: r.project_id } });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Failed"),
  });

  const skipM = useMutation({
    mutationFn: (id: string) => setStatus({ data: { id, status: "skipped" } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["opportunities"] }),
  });

  const visible = data.filter((o) => o.status !== "skipped");

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <div className="flex items-start justify-between mb-6">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Target className="size-5 text-primary" />
            <h1 className="text-xl font-semibold">Opportunity Hunter</h1>
          </div>
          <p className="text-sm text-muted-foreground">
            Live feed from Superteam Earn + Devpost. Ranked by reward, difficulty, success probability, and your stored preferences.
          </p>
        </div>
        <Button onClick={() => refreshM.mutate()} disabled={refreshM.isPending}>
          <RefreshCw className={`size-4 mr-1.5 ${refreshM.isPending ? "animate-spin" : ""}`} />
          {refreshM.isPending ? "Refreshing…" : "Refresh & rank"}
        </Button>
      </div>

      {isLoading ? (
        <div className="font-mono text-xs text-muted-foreground">// loading opportunities…</div>
      ) : visible.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-12 text-center">
          <div className="font-mono text-xs text-muted-foreground mb-3">// no opportunities yet</div>
          <Button onClick={() => refreshM.mutate()} disabled={refreshM.isPending}>
            <RefreshCw className="size-4 mr-1.5" /> Fetch first batch
          </Button>
        </div>
      ) : (
        <ul className="space-y-3">
          {visible.map((o) => (
            <li key={o.id} className="rounded-xl border border-border bg-card p-4">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                    <Badge variant="outline" className="font-mono text-[10px] uppercase">{o.kind}</Badge>
                    <Badge variant="outline" className="font-mono text-[10px] uppercase">{o.source}</Badge>
                    {o.status !== "new" && (
                      <Badge variant="outline" className="font-mono text-[10px] uppercase bg-primary/10 text-primary border-primary/30">
                        {o.status}
                      </Badge>
                    )}
                    {o.score != null && <ScoreBadge score={o.score} />}
                  </div>
                  <h3 className="font-semibold text-sm">{o.title}</h3>
                  <div className="flex flex-wrap gap-3 mt-2 text-xs text-muted-foreground font-mono">
                    {o.reward_usd != null && <span>${Number(o.reward_usd).toLocaleString()}</span>}
                    {o.deadline && <span>due {new Date(o.deadline).toLocaleDateString()}</span>}
                  </div>
                  {o.score_reason && (
                    <p className="mt-2 text-xs text-muted-foreground italic">{o.score_reason}</p>
                  )}
                </div>
                <div className="flex flex-col gap-1.5 shrink-0">
                  <Button size="sm" onClick={() => execM.mutate(o.id)} disabled={execM.isPending}>
                    <Zap className="size-3.5 mr-1.5" /> Execute
                  </Button>
                  <Button size="sm" variant="outline" asChild>
                    <a href={o.url} target="_blank" rel="noreferrer">
                      <ExternalLink className="size-3.5 mr-1.5" /> Source
                    </a>
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => skipM.mutate(o.id)}>
                    <EyeOff className="size-3.5 mr-1.5" /> Skip
                  </Button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ScoreBadge({ score }: { score: number }) {
  const cls =
    score >= 80 ? "bg-primary/15 text-primary border-primary/30"
    : score >= 60 ? "bg-warning/15 text-warning border-warning/30"
    : "bg-muted text-muted-foreground border-border";
  return <Badge className={`font-mono text-[10px] uppercase border ${cls}`}>score {score}</Badge>;
}
