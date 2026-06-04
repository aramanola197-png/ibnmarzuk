import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { listExecutionMetrics } from "@/lib/projects.functions";
import { Clock, DollarSign, Bot, FileText, Rocket } from "lucide-react";

export function ExecutionMetricsCard({ projectId }: { projectId: string }) {
  const fetchMetrics = useServerFn(listExecutionMetrics);
  const { data } = useQuery({
    queryKey: ["execution-metrics", projectId],
    queryFn: () => fetchMetrics({ data: { project_id: projectId } }),
  });

  const rows = (data?.metrics ?? []) as Array<{
    runtime_seconds: number | null;
    tokens_used: number | null;
    estimated_cost: number | string | null;
    agent_count: number | null;
    artifact_count: number | null;
    deployment_count: number | null;
  }>;
  type Acc = {
    runtime_seconds: number;
    tokens_used: number;
    estimated_cost: number;
    agent_count: number;
    artifact_count: number;
    deployment_count: number;
  };
  const initial: Acc = {
    runtime_seconds: 0,
    tokens_used: 0,
    estimated_cost: 0,
    agent_count: 0,
    artifact_count: 0,
    deployment_count: 0,
  };
  const m: Acc = rows.reduce<Acc>(
    (acc, r) => ({
      runtime_seconds: acc.runtime_seconds + (r.runtime_seconds ?? 0),
      tokens_used: acc.tokens_used + (r.tokens_used ?? 0),
      estimated_cost: acc.estimated_cost + Number(r.estimated_cost ?? 0),
      agent_count: acc.agent_count + (r.agent_count ?? 0),
      artifact_count: acc.artifact_count + (r.artifact_count ?? 0),
      deployment_count: acc.deployment_count + (r.deployment_count ?? 0),
    }),
    initial,
  );



  const fmtDuration = (s: number) =>
    s < 60 ? `${s}s` : s < 3600 ? `${Math.round(s / 60)}m` : `${(s / 3600).toFixed(1)}h`;

  const stats = [
    { icon: Clock, label: "Runtime", value: fmtDuration(m.runtime_seconds) },
    { icon: DollarSign, label: "Est. cost", value: `$${m.estimated_cost.toFixed(2)}` },
    { icon: Bot, label: "Agents", value: m.agent_count },
    { icon: FileText, label: "Artifacts", value: m.artifact_count },
    { icon: Rocket, label: "Deployments", value: m.deployment_count },
  ];

  return (
    <div className="rounded-lg border border-border bg-card/40 p-4">
      <div className="font-mono text-[10px] uppercase text-muted-foreground mb-3">
        // Execution metrics
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {stats.map((s) => (
          <div key={s.label} className="rounded-md border border-border bg-background px-3 py-2.5">
            <div className="flex items-center gap-1.5 text-[10px] uppercase font-mono text-muted-foreground mb-1">
              <s.icon className="size-3" />
              {s.label}
            </div>
            <div className="text-lg font-semibold tabular-nums">{s.value}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
