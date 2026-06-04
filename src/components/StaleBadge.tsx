import { AlertTriangle } from "lucide-react";

export function StaleBadge({ className = "" }: { className?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border border-warning/40 bg-warning/15 px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wide text-warning ${className}`}
      title="Upstream stage changed. Rerun to refresh."
    >
      <AlertTriangle className="size-2.5" />
      Stale
    </span>
  );
}
