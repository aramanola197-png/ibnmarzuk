import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { listProjects } from "@/lib/projects.functions";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ArrowRight, Folder, Plus } from "lucide-react";
import { formatDistanceToNow } from "date-fns";

export const Route = createFileRoute("/_authenticated/projects/")({
  head: () => ({ meta: [{ title: "Projects — APEX OS" }] }),
  component: ProjectsPage,
});

const STATUS_COLORS: Record<string, string> = {
  pending: "bg-muted text-muted-foreground",
  running: "bg-warning/20 text-warning border-warning/30",
  complete: "bg-primary/15 text-primary border-primary/30",
  failed: "bg-destructive/20 text-destructive border-destructive/30",
};

function ProjectsPage() {
  const fetchProjects = useServerFn(listProjects);
  const { data, isLoading } = useQuery({ queryKey: ["projects"], queryFn: () => fetchProjects() });

  return (
    <div className="mx-auto max-w-5xl px-6 py-12">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Projects</h1>
          <p className="text-muted-foreground text-sm mt-1">Every execution APEX has run for you.</p>
        </div>
        <Link to="/app"><Button><Plus className="size-4 mr-1" /> New Execution</Button></Link>
      </div>

      {isLoading ? (
        <div className="text-muted-foreground font-mono text-sm">Loading…</div>
      ) : !data || data.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card/30 p-16 text-center">
          <Folder className="size-10 text-muted-foreground mx-auto mb-4" />
          <h3 className="font-semibold text-lg">No projects yet</h3>
          <p className="text-sm text-muted-foreground mt-1 max-w-md mx-auto">
            Drop your first input — a bounty, brief, or idea — and APEX will run the full execution pipeline.
          </p>
          <Link to="/app" className="inline-block mt-6">
            <Button>Start Executing <ArrowRight className="size-4 ml-1" /></Button>
          </Link>
        </div>
      ) : (
        <div className="grid gap-3">
          {data.map((p) => (
            <Link
              key={p.id}
              to="/projects/$id"
              params={{ id: p.id }}
              className="group rounded-xl border border-border bg-card p-5 flex items-center justify-between gap-4 hover:border-primary/40 transition-colors"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <Badge variant="outline" className="font-mono text-[10px] uppercase">{p.type}</Badge>
                  <Badge className={`font-mono text-[10px] uppercase border ${STATUS_COLORS[p.status] ?? ""}`}>{p.status}</Badge>
                </div>
                <div className="font-medium truncate">{p.title}</div>
                <div className="text-xs text-muted-foreground mt-1">
                  {formatDistanceToNow(new Date(p.created_at), { addSuffix: true })}
                </div>
              </div>
              <ArrowRight className="size-4 text-muted-foreground group-hover:text-primary transition-colors shrink-0" />
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
