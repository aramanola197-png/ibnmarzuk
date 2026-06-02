import { AGENT_BY_ID, type AgentId } from "@/lib/agents";
import { ScrollArea } from "@/components/ui/scroll-area";

export interface AuditEvent {
  id: string;
  stage: string;
  agent: string | null;
  event: string;
  message: string | null;
  created_at: string;
}

const STAGE_TAB: Record<string, string> = {
  ingest: "Research",
  research: "Research",
  strategy: "Strategy",
  code: "Development",
  content: "Content",
  audit: "Submission",
};

const EVENT_LABEL: Record<string, string> = {
  stage_started: "started",
  stage_completed: "completed",
  stage_failed: "failed",
  stage_reassigned: "reassigned",
  stage_rerun_started: "manual rerun",
};

const EVENT_TONE: Record<string, string> = {
  stage_started: "text-warning",
  stage_completed: "text-primary",
  stage_failed: "text-destructive",
  stage_reassigned: "text-foreground",
  stage_rerun_started: "text-warning",
};

function fmt(ts: string) {
  const d = new Date(ts);
  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export function AuditTrail({ tab, events }: { tab: string; events: AuditEvent[] }) {
  const filtered = events.filter((e) => STAGE_TAB[e.stage] === tab);
  if (filtered.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-border p-6 text-center">
        <div className="font-mono text-[11px] text-muted-foreground">// no audit events yet for {tab.toLowerCase()}</div>
      </div>
    );
  }
  return (
    <div className="rounded-lg border border-border bg-card/40">
      <div className="px-4 py-2.5 border-b border-border flex items-center justify-between">
        <div className="font-mono text-[10px] uppercase text-muted-foreground">// Audit Trail · {tab}</div>
        <div className="text-[10px] text-muted-foreground">{filtered.length} events</div>
      </div>
      <ScrollArea className="max-h-72">
        <ul className="divide-y divide-border">
          {filtered.map((e) => {
            const agent = e.agent ? AGENT_BY_ID[e.agent as AgentId]?.name ?? e.agent : null;
            return (
              <li key={e.id} className="px-4 py-2.5 text-xs flex items-start gap-3">
                <span className="font-mono text-[10px] text-muted-foreground shrink-0 w-32">{fmt(e.created_at)}</span>
                <span className="font-mono text-[10px] uppercase shrink-0 w-20 text-muted-foreground">{e.stage}</span>
                <span className={`font-mono text-[10px] uppercase shrink-0 w-24 ${EVENT_TONE[e.event] ?? "text-foreground"}`}>
                  {EVENT_LABEL[e.event] ?? e.event}
                </span>
                <span className="text-foreground/80 truncate flex-1">
                  {agent ? <span className="font-medium">{agent}</span> : null}
                  {agent && e.message ? " · " : null}
                  {e.message ? <span className="text-muted-foreground">{e.message}</span> : null}
                </span>
              </li>
            );
          })}
        </ul>
      </ScrollArea>
    </div>
  );
}
