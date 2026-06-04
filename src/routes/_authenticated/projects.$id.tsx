import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useCallback } from "react";
import { getProject, executeProject } from "@/lib/projects.functions";
import { AGENT_BY_ID } from "@/lib/agents";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { ArtifactViewer } from "@/components/ArtifactViewer";
import { ArtifactHistory } from "@/components/ArtifactHistory";
import { AuditTrail } from "@/components/AuditTrail";
import { StageControls } from "@/components/StageControls";
import { MembersPanel } from "@/components/MembersPanel";
import { AuditLogPanel } from "@/components/AuditLogPanel";
import { ExecutionMetricsCard } from "@/components/ExecutionMetricsCard";
import { StaleBadge } from "@/components/StaleBadge";
import { can } from "@/lib/permissions";
import { useProjectRealtime } from "@/hooks/useProjectRealtime";
import { ArrowLeft, CheckCircle2, Circle, Loader2, RefreshCw, XCircle } from "lucide-react";

import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/projects/$id")({
  head: () => ({ meta: [{ title: "Workspace — APEX OS" }] }),
  component: Workspace,
});

const STAGES = [
  { id: "ingest", label: "Ingest", tab: "Research" },
  { id: "research", label: "Research", tab: "Research" },
  { id: "strategy", label: "Strategy", tab: "Strategy" },
  { id: "code", label: "Architecture", tab: "Development" },
  { id: "content", label: "Content", tab: "Content" },
  { id: "audit", label: "Audit", tab: "Submission" },
] as const;

const TABS = ["Research", "Strategy", "Development", "Content", "Submission"] as const;
const META_TABS = ["Access", "Audit", "Metrics"] as const;


function Workspace() {
  const { id } = Route.useParams();
  const fetchProject = useServerFn(getProject);
  const runExecute = useServerFn(executeProject);

  const { data, refetch, isLoading } = useQuery({
    queryKey: ["project", id],
    queryFn: () => fetchProject({ data: { id } }),
  });

  const onChange = useCallback(() => {
    refetch();
  }, [refetch]);
  useProjectRealtime(id, onChange);

  const project = data?.project;
  const runs = data?.runs ?? [];
  const artifacts = data?.artifacts ?? [];
  const versions = data?.versions ?? [];
  const events = data?.events ?? [];
  const myRole = (data?.my_role ?? null) as "owner" | "editor" | "viewer" | null;
  const canEdit = can.edit(myRole);


  const getStageStatus = (stage: string) =>
    runs.find((r) => r.stage === stage)?.status ?? "pending";
  const getStageError = (stage: string) =>
    runs.find((r) => r.stage === stage)?.error ?? null;
  const getStageAgentId = (stage: string) =>
    (runs.find((r) => r.stage === stage)?.agent ?? null) as string | null;
  const getStageAgent = (stage: string) => {
    const agentId = getStageAgentId(stage);
    return agentId ? AGENT_BY_ID[agentId as keyof typeof AGENT_BY_ID]?.name : null;
  };

  if (isLoading) {
    return <div className="p-8 text-muted-foreground font-mono text-sm">Loading workspace…</div>;
  }
  if (!project) {
    return <div className="p-8 text-muted-foreground">Project not found.</div>;
  }

  const rerun = () => {
    toast.message("Re-executing pipeline…");
    runExecute({ data: { id } }).catch((e) =>
      toast.error(e instanceof Error ? e.message : "Failed"),
    );
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] min-h-[calc(100vh-3.5rem)]">
      {/* CENTER */}
      <div className="border-r border-border min-w-0">
        <div className="px-6 py-5 border-b border-border">
          <Link to="/projects" className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground mb-2">
            <ArrowLeft className="size-3.5" /> All projects
          </Link>
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2 mb-1.5">
                <Badge variant="outline" className="font-mono text-[10px] uppercase">{project.type}</Badge>
                <Badge variant="outline" className="font-mono text-[10px] uppercase">{project.input_kind}</Badge>
                <StatusBadge status={project.status} />
              </div>
              <h1 className="text-xl font-semibold truncate">{project.title}</h1>
            </div>
            <Button variant="outline" size="sm" onClick={rerun} disabled={project.status === "running"}>
              <RefreshCw className="size-3.5 mr-1.5" /> Re-execute
            </Button>
          </div>
        </div>

        <div className="px-6 py-4 border-b border-border bg-card/40">
          <div className="font-mono text-[10px] uppercase text-muted-foreground mb-1.5">// Input</div>
          <p className="text-sm text-muted-foreground line-clamp-3 whitespace-pre-wrap">{project.input_payload}</p>
        </div>

        <Tabs defaultValue="Research" className="p-6">
          <TabsList className="bg-card border border-border">
            {TABS.map((t) => {
              const tabStages = STAGES.filter((s) => s.tab === t);
              const running = tabStages.some((s) => getStageStatus(s.id) === "running");
              return (
                <TabsTrigger key={t} value={t}>
                  <span className="flex items-center gap-1.5">
                    {running && <Loader2 className="size-3 animate-spin text-primary" />}
                    {t}
                  </span>
                </TabsTrigger>
              );
            })}
            {META_TABS.map((t) => (
              <TabsTrigger key={t} value={t}>{t}</TabsTrigger>
            ))}
          </TabsList>
          <TabsContent value="Access" className="mt-6">
            <MembersPanel projectId={id} myRole={myRole} />
          </TabsContent>
          <TabsContent value="Audit" className="mt-6">
            <AuditLogPanel projectId={id} />
          </TabsContent>
          <TabsContent value="Metrics" className="mt-6">
            <ExecutionMetricsCard projectId={id} />
          </TabsContent>
          {TABS.map((tab) => {
            const items = artifacts.filter((a) => a.tab === tab);

            const tabStages = STAGES.filter((s) => s.tab === tab);
            const isRunning = tabStages.some((s) => getStageStatus(s.id) === "running");
            return (
              <TabsContent key={tab} value={tab} className="mt-6 space-y-4">
                {items.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-border p-12 text-center">
                    <div className="font-mono text-xs text-muted-foreground">
                      {isRunning
                        ? `// generating ${tab.toLowerCase()}…`
                        : project.status === "running" || project.status === "pending"
                        ? `// awaiting ${tab.toLowerCase()} output…`
                        : `// no ${tab.toLowerCase()} artifact yet`}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {items.map((a) => {
                      const streaming = isRunning && (!a.content_md || a.content_md.length < 100);
                      const isStillStreaming = isRunning && tabStages.some((s) => getStageStatus(s.id) === "running");
                      return (
                        <ArtifactViewer
                          key={a.id}
                          title={a.title}
                          kind={a.kind}
                          content={a.content_md ?? ""}
                          streaming={streaming || isStillStreaming}
                          history={
                            <ArtifactHistory
                              tab={a.tab}
                              kind={a.kind}
                              currentContent={a.content_md ?? ""}
                              versions={versions}
                              onRestored={refetch}
                            />
                          }
                        />
                      );
                    })}
                  </div>
                )}
                <AuditTrail tab={tab} events={events} />
              </TabsContent>
            );
          })}
        </Tabs>
      </div>

      {/* RIGHT */}
      <aside className="bg-card/30 px-6 py-6">
        <div className="font-mono text-[10px] uppercase text-muted-foreground mb-4">// Execution Status</div>
        <ScrollArea className="h-full">
          <ul className="space-y-1.5">
            {STAGES.map((s) => {
              const status = getStageStatus(s.id);
              const err = getStageError(s.id);
              const agentName = getStageAgent(s.id);
              const agentId = getStageAgentId(s.id);
              const projectRunning = project.status === "running";
              return (
                <li key={s.id} className="rounded-lg border border-border bg-background px-3 py-2.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <StageIcon status={status} />
                      <span className="text-sm">{s.label}</span>
                    </div>
                    <span className="font-mono text-[10px] uppercase text-muted-foreground">{status}</span>
                  </div>
                  {agentName && (
                    <div className="mt-1.5 flex items-center gap-1.5">
                      <span className="inline-block h-1.5 w-1.5 rounded-full bg-primary" />
                      <span className="text-[11px] text-muted-foreground">{agentName}</span>
                    </div>
                  )}
                  {status === "failed" && err && (
                    <p className="mt-2 text-[11px] text-destructive font-mono line-clamp-3">{err}</p>
                  )}
                  <StageControls
                    projectId={id}
                    stage={s.id}
                    currentAgent={agentId}
                    disabled={projectRunning || status === "running"}
                    onChanged={refetch}
                  />
                </li>
              );
            })}
          </ul>
        </ScrollArea>
      </aside>
    </div>
  );
}

function StageIcon({ status }: { status: string }) {
  if (status === "complete") return <CheckCircle2 className="size-4 text-primary" />;
  if (status === "running") return <Loader2 className="size-4 text-warning animate-spin" />;
  if (status === "failed") return <XCircle className="size-4 text-destructive" />;
  return <Circle className="size-4 text-muted-foreground" />;
}

function StatusBadge({ status }: { status: string }) {
  const cls =
    status === "complete" ? "bg-primary/15 text-primary border-primary/30"
    : status === "running" ? "bg-warning/15 text-warning border-warning/30"
    : status === "failed" ? "bg-destructive/15 text-destructive border-destructive/30"
    : "bg-muted text-muted-foreground";
  return <Badge className={`font-mono text-[10px] uppercase border ${cls}`}>{status}</Badge>;
}
