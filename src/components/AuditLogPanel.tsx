import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { listAuditLogs } from "@/lib/projects.functions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ChevronDown, ChevronRight } from "lucide-react";

interface AuditRow {
  id: string;
  event_type: string;
  actor_id: string | null;
  created_at: string;
  payload: Record<string, unknown> | null;
}

const EVENT_TONE: Record<string, string> = {
  agent_reassigned: "bg-primary/10 text-primary border-primary/30",
  stage_rerun_started: "bg-warning/10 text-warning border-warning/30",
  stage_rerun_completed: "bg-primary/10 text-primary border-primary/30",
  stage_invalidated: "bg-warning/10 text-warning border-warning/30",
  snapshot_restore_started: "bg-warning/10 text-warning border-warning/30",
  snapshot_restore_completed: "bg-primary/10 text-primary border-primary/30",
  member_added: "bg-primary/10 text-primary border-primary/30",
  member_removed: "bg-destructive/10 text-destructive border-destructive/30",
  member_role_changed: "bg-secondary text-foreground border-border",
  github_push: "bg-primary/10 text-primary border-primary/30",
  github_permission_denied: "bg-destructive/10 text-destructive border-destructive/30",
};

export function AuditLogPanel({ projectId }: { projectId: string }) {
  const fetchLogs = useServerFn(listAuditLogs);
  const { data, isLoading } = useQuery({
    queryKey: ["audit-logs", projectId],
    queryFn: () => fetchLogs({ data: { project_id: projectId, limit: 200 } }),
  });

  const logs = (data?.logs ?? []) as AuditRow[];
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const toggle = (id: string) => {
    const next = new Set(expanded);
    next.has(id) ? next.delete(id) : next.add(id);
    setExpanded(next);
  };

  if (isLoading) {
    return <div className="font-mono text-xs text-muted-foreground">// loading audit trail…</div>;
  }
  if (!logs.length) {
    return (
      <div className="rounded-xl border border-dashed border-border p-12 text-center font-mono text-xs text-muted-foreground">
        // no governance events recorded yet
      </div>
    );
  }

  return (
    <ul className="divide-y divide-border rounded-lg border border-border bg-card/40">
      {logs.map((log) => {
        const isOpen = expanded.has(log.id);
        const tone = EVENT_TONE[log.event_type] ?? "bg-muted text-muted-foreground border-border";
        return (
          <li key={log.id} className="px-4 py-3">
            <button
              onClick={() => toggle(log.id)}
              className="w-full flex items-start gap-3 text-left"
            >
              {isOpen ? (
                <ChevronDown className="size-3.5 mt-1 text-muted-foreground" />
              ) : (
                <ChevronRight className="size-3.5 mt-1 text-muted-foreground" />
              )}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <Badge className={`font-mono text-[10px] uppercase border ${tone}`}>
                    {log.event_type.replace(/_/g, ".")}
                  </Badge>
                  <span className="text-[11px] font-mono text-muted-foreground">
                    {new Date(log.created_at).toLocaleString()}
                  </span>
                  {log.actor_id && (
                    <span className="text-[11px] font-mono text-muted-foreground">
                      · actor {log.actor_id.slice(0, 8)}
                    </span>
                  )}
                </div>
              </div>
            </button>
            {isOpen && log.payload && (
              <pre className="ml-6 mt-2 rounded-md bg-background border border-border p-2 text-[11px] font-mono overflow-x-auto">
                {JSON.stringify(log.payload, null, 2)}
              </pre>
            )}
          </li>
        );
      })}
      <li className="px-4 py-2">
        <Button variant="ghost" size="sm" className="text-[11px] text-muted-foreground">
          Showing {logs.length} events
        </Button>
      </li>
    </ul>
  );
}
