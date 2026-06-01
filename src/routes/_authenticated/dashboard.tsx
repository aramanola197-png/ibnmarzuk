import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { listProjects } from "@/lib/projects.functions";
import { getGithubStatus } from "@/lib/github.functions";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ArrowRight, Folder, Github, Plus, Sparkles, Zap } from "lucide-react";
import { formatDistanceToNow } from "date-fns";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({ meta: [{ title: "Dashboard — APEX OS" }] }),
  component: Dashboard,
});

function Dashboard() {
  const list = useServerFn(listProjects);
  const gh = useServerFn(getGithubStatus);
  const { data: projects } = useQuery({ queryKey: ["projects"], queryFn: () => list() });
  const { data: github } = useQuery({ queryKey: ["gh-status"], queryFn: () => gh() });

  const active = (projects ?? []).filter((p) => p.status === "running" || p.status === "pending");
  const recent = (projects ?? []).slice(0, 6);

  return (
    <div className="mx-auto max-w-6xl px-6 py-10">
      <div className="flex items-center justify-between mb-8">
        <div>
          <p className="font-mono text-xs text-primary tracking-wider">// APEX DASHBOARD</p>
          <h1 className="text-3xl font-bold tracking-tight mt-1">Command Overview</h1>
        </div>
        <Link to="/app"><Button><Plus className="size-4 mr-1" /> New Execution</Button></Link>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-8">
        <StatCard label="Active" value={active.length} icon={Zap} />
        <StatCard label="Total Projects" value={projects?.length ?? 0} icon={Folder} />
        <StatCard label="GitHub" value={github?.connected ? `@${github.login}` : "Not connected"} icon={Github} small />
        <StatCard label="Agents" value={11} icon={Sparkles} />
      </div>

      <div className="grid lg:grid-cols-[1fr_320px] gap-6">
        <div>
          <h2 className="font-semibold mb-3">Recent Projects</h2>
          {!recent.length ? (
            <Card className="p-10 text-center border-dashed">
              <Folder className="size-10 text-muted-foreground mx-auto mb-3" />
              <p className="text-sm text-muted-foreground">No projects yet.</p>
              <Link to="/app" className="inline-block mt-4"><Button>Start Executing <ArrowRight className="size-4 ml-1" /></Button></Link>
            </Card>
          ) : (
            <div className="grid gap-2">
              {recent.map((p) => (
                <Link key={p.id} to="/projects/$id" params={{ id: p.id }}
                  className="group rounded-xl border border-border bg-card p-4 flex items-center justify-between hover:border-primary/40 transition-colors">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <Badge variant="outline" className="font-mono text-[10px] uppercase">{p.type}</Badge>
                      <Badge variant="outline" className="font-mono text-[10px] uppercase">{p.status}</Badge>
                    </div>
                    <div className="font-medium truncate">{p.title}</div>
                    <div className="text-xs text-muted-foreground mt-0.5">{formatDistanceToNow(new Date(p.created_at), { addSuffix: true })}</div>
                  </div>
                  <ArrowRight className="size-4 text-muted-foreground group-hover:text-primary shrink-0" />
                </Link>
              ))}
            </div>
          )}
        </div>
        <div>
          <h2 className="font-semibold mb-3">Quick Actions</h2>
          <Card className="p-4 space-y-2">
            <Link to="/agents"><Button variant="outline" className="w-full justify-start"><Sparkles className="size-4" /> Browse Agents</Button></Link>
            <Link to="/settings"><Button variant="outline" className="w-full justify-start"><Github className="size-4" /> {github?.connected ? "Manage GitHub" : "Connect GitHub"}</Button></Link>
            <Link to="/projects"><Button variant="outline" className="w-full justify-start"><Folder className="size-4" /> All Projects</Button></Link>
          </Card>
        </div>
      </div>
    </div>
  );
}

function StatCard({ label, value, icon: Icon, small }: { label: string; value: string | number; icon: React.ElementType; small?: boolean }) {
  return (
    <Card className="p-4">
      <div className="flex items-center justify-between mb-2">
        <span className="font-mono text-[10px] uppercase text-muted-foreground">{label}</span>
        <Icon className="size-4 text-primary" />
      </div>
      <div className={small ? "text-lg font-semibold truncate" : "text-2xl font-bold"}>{value}</div>
    </Card>
  );
}
