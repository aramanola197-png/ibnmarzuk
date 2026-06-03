import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { listStageSnapshots } from "@/lib/members.functions";
import { AGENT_BY_ID, type AgentId } from "@/lib/agents";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { ArtifactViewer } from "@/components/ArtifactViewer";
import { History, ChevronRight } from "lucide-react";

interface Snapshot {
  id: string;
  stage: string;
  agent: string | null;
  triggered_by: string | null;
  reason: string;
  created_at: string;
  artifact_snapshot: { title?: string; content_md?: string | null; kind?: string } | null;
}

export function StageHistory({
  projectId,
  stage,
  disabled,
}: {
  projectId: string;
  stage: string;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState<Snapshot | null>(null);
  const fetchSnapshots = useServerFn(listStageSnapshots);

  const { data } = useQuery({
    queryKey: ["stage-history", projectId, stage],
    queryFn: () => fetchSnapshots({ data: { project_id: projectId, stage } }),
    enabled: open,
  });

  const snapshots = (data?.snapshots ?? []) as Snapshot[];

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className="h-7 px-2 text-[11px] gap-1.5"
          disabled={disabled}
        >
          <History className="size-3" />
          History
        </Button>
      </SheetTrigger>
      <SheetContent side="right" className="w-full sm:max-w-2xl flex flex-col">
        <SheetHeader>
          <SheetTitle className="font-mono text-xs uppercase">
            // {stage} · history
          </SheetTitle>
        </SheetHeader>
        <div className="grid grid-cols-[260px_1fr] gap-3 mt-4 flex-1 min-h-0">
          <div className="border border-border rounded-md overflow-auto">
            {snapshots.length === 0 ? (
              <div className="p-4 text-xs text-muted-foreground font-mono">
                // no snapshots yet
              </div>
            ) : (
              <ul>
                {snapshots.map((s) => {
                  const isActive = active?.id === s.id;
                  const agentName = s.agent
                    ? AGENT_BY_ID[s.agent as AgentId]?.name ?? s.agent
                    : "—";
                  return (
                    <li key={s.id}>
                      <button
                        onClick={() => setActive(s)}
                        className={`w-full text-left px-3 py-2 text-xs border-b border-border hover:bg-accent flex items-center justify-between gap-2 ${
                          isActive ? "bg-accent" : ""
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="font-medium truncate">{agentName}</div>
                          <div className="text-[10px] text-muted-foreground font-mono">
                            {new Date(s.created_at).toLocaleString()}
                          </div>
                        </div>
                        <ChevronRight className="size-3 text-muted-foreground shrink-0" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
          <div className="border border-border rounded-md overflow-auto p-3">
            {active ? (
              <ArtifactViewer
                title={active.artifact_snapshot?.title ?? `${active.stage} snapshot`}
                kind={active.artifact_snapshot?.kind ?? "snapshot"}
                content={active.artifact_snapshot?.content_md ?? "_(no captured content)_"}
              />
            ) : (
              <div className="text-xs text-muted-foreground font-mono">
                // select a snapshot to inspect
              </div>
            )}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
