import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { reassignStage, rerunStage } from "@/lib/projects.functions";
import { AGENTS, type AgentId } from "@/lib/agents";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Play, UserCog, Loader2, Lock } from "lucide-react";
import { toast } from "sonner";
import { StageHistory } from "./StageHistory";

export function StageControls({
  projectId,
  stage,
  currentAgent,
  disabled,
  onChanged,
  canEdit = true,
}: {
  projectId: string;
  stage: string;
  currentAgent: string | null;
  disabled?: boolean;
  onChanged?: () => void;
  canEdit?: boolean;
}) {
  const reassign = useServerFn(reassignStage);
  const rerun = useServerFn(rerunStage);
  const [busy, setBusy] = useState<"reassign" | "rerun" | null>(null);
  const [open, setOpen] = useState(false);

  const handleReassign = async (agent: AgentId) => {
    if (agent === currentAgent) {
      setOpen(false);
      return;
    }
    setBusy("reassign");
    try {
      // cast to satisfy generated zod enum
      await reassign({ data: { project_id: projectId, stage: stage as never, agent: agent as never } });
      toast.success(`Reassigned to ${AGENTS.find((a) => a.id === agent)?.name}`);
      setOpen(false);
      onChanged?.();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to reassign");
    } finally {
      setBusy(null);
    }
  };

  const handleRerun = async () => {
    setBusy("rerun");
    toast.message(`Re-executing ${stage}…`);
    try {
      await rerun({ data: { project_id: projectId, stage: stage as never } });
      onChanged?.();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Rerun failed");
    } finally {
      setBusy(null);
    }
  };

  if (!canEdit) {
    return (
      <div className="flex items-center gap-1 mt-2">
        <span
          className="inline-flex items-center gap-1.5 h-7 px-2 text-[11px] text-muted-foreground"
          title="Read-only access — owner or editor role required"
        >
          <Lock className="size-3" />
          Read-only
        </span>
        <StageHistory projectId={projectId} stage={stage} />
      </div>
    );
  }

  return (
    <div className="flex items-center gap-1 mt-2 flex-wrap">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="ghost"
            size="sm"
            className="h-7 px-2 text-[11px] gap-1.5"
            disabled={disabled || busy !== null}
          >
            {busy === "reassign" ? <Loader2 className="size-3 animate-spin" /> : <UserCog className="size-3" />}
            Reassign
          </Button>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-64 p-1">
          <div className="px-2 py-1.5 text-[10px] font-mono uppercase text-muted-foreground">
            // Pick a specialist
          </div>
          <ul className="max-h-72 overflow-auto">
            {AGENTS.map((a) => (
              <li key={a.id}>
                <button
                  type="button"
                  onClick={() => handleReassign(a.id)}
                  className={`w-full text-left px-2 py-1.5 rounded-sm text-xs hover:bg-accent ${
                    a.id === currentAgent ? "bg-accent/60" : ""
                  }`}
                >
                  <div className="font-medium">{a.name}</div>
                  <div className="text-[10px] text-muted-foreground truncate">{a.role}</div>
                </button>
              </li>
            ))}
          </ul>
        </PopoverContent>
      </Popover>
      <Button
        variant="ghost"
        size="sm"
        className="h-7 px-2 text-[11px] gap-1.5"
        disabled={disabled || busy !== null}
        onClick={handleRerun}
      >
        {busy === "rerun" ? <Loader2 className="size-3 animate-spin" /> : <Play className="size-3" />}
        Rerun
      </Button>
      <StageHistory projectId={projectId} stage={stage} />
    </div>
  );
}
