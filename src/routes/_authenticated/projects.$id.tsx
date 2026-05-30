import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { getProject, executeProject } from "@/lib/projects.functions";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { ArrowLeft, CheckCircle2, Circle, Copy, Loader2, RefreshCw, XCircle } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/projects/$id")({
  head: () => ({ meta: [{ title: "Workspace — APEX OS" }] }),
  component: Workspace,
});

const STAGES = [
  { id: "ingest", label: "Ingest" },
  { id: "research", label: "Research" },
  { id: "strategy", label: "Strategy" },
  { id: "code", label: "Architecture" },
  { id: "content", label: "Content" },
  { id: "audit", label: "Audit" },
] as const;

const TABS = ["Research", "Strategy", "Development", "Content", "Submission"] as const;

function Workspace() {
  const { id } = Route.useParams();
  const fetchProject = useServerFn(getProject);
  const runExecute = useServerFn(executeProject);

  const { data, refetch, isLoading } = useQuery({
    queryKey: ["project", id],
    queryFn: () => fetchProject({ data: { id } }),
    refetchInterval: (q) => {
      const s = q.state.data?.project?.status;
      return s === "running" || s === "pending" ? 2500 : false;
    },
  });

  const project = data?.project;
  const runs = data?.runs ?? [];
  const artifacts = data?.artifacts ?? [];

  const getStageStatus = (stage: string) =>
    runs.find((r) => r.stage === stage)?.status ?? "pending";

  if (isLoading) {
    return <div className="p-8 text-muted-foreground font-mono text-sm">Loading workspace…</div>;
  }
  if (!project) {
    return <div className="p-8 text-muted-foreground">Project not found.</div>;
  }

  const rerun = async () => {
    toast.message("Re-executing pipeline…");
    runExecute({ data: { id } })
      .then(() => refetch())
      .catch((e) => toast.error(e instanceof Error ? e.message : "Failed"));
    setTimeout(() => refetch(), 800);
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
            {TABS.map((t) => (
              <TabsTrigger key={t} value={t}>{t}</TabsTrigger>
            ))}
          </TabsList>
          {TABS.map((tab) => {
            const items = artifacts.filter((a) => a.tab === tab);
            return (
              <TabsContent key={tab} value={tab} className="mt-6">
                {items.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-border p-12 text-center">
                    <div className="font-mono text-xs text-muted-foreground">
                      {project.status === "running" || project.status === "pending"
                        ? `// awaiting ${tab.toLowerCase()} output…`
                        : `// no ${tab.toLowerCase()} artifact yet`}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {items.map((a) => (
                      <ArtifactCard key={a.id} title={a.title} content={a.content_md ?? ""} />
                    ))}
                  </div>
                )}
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
              return (
                <li key={s.id} className="flex items-center justify-between rounded-lg border border-border bg-background px-3 py-2.5">
                  <div className="flex items-center gap-2.5">
                    <StageIcon status={status} />
                    <span className="text-sm">{s.label}</span>
                  </div>
                  <span className="font-mono text-[10px] uppercase text-muted-foreground">{status}</span>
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

function ArtifactCard({ title, content }: { title: string; content: string }) {
  return (
    <div className="rounded-xl border border-border bg-card overflow-hidden">
      <div className="flex items-center justify-between px-5 py-3 border-b border-border bg-background/50">
        <h3 className="font-semibold text-sm">{title}</h3>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            navigator.clipboard.writeText(content);
            toast.success("Copied to clipboard");
          }}
        >
          <Copy className="size-3.5 mr-1.5" /> Copy
        </Button>
      </div>
      <pre className="p-5 text-sm whitespace-pre-wrap font-sans leading-relaxed text-foreground/90 max-h-[600px] overflow-auto">
        {content}
      </pre>
    </div>
  );
}
