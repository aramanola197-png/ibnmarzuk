import { useEffect, useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { diffLines } from "diff";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { History, RotateCcw, GitCompare } from "lucide-react";
import { toast } from "sonner";
import { getArtifactVersion, restoreArtifactVersion } from "@/lib/projects.functions";

export interface VersionRow {
  id: string;
  tab: string;
  kind: string;
  title: string;
  version: number;
  source: string | null;
  created_at: string;
}

interface Props {
  tab: string;
  kind: string;
  currentContent: string;
  versions: VersionRow[];
  onRestored?: () => void;
}

export function ArtifactHistory({ tab, kind, currentContent, versions, onRestored }: Props) {
  const fetchVersion = useServerFn(getArtifactVersion);
  const doRestore = useServerFn(restoreArtifactVersion);

  const [open, setOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [versionBody, setVersionBody] = useState<string>("");
  const [loading, setLoading] = useState(false);

  const items = useMemo(
    () => versions.filter((v) => v.tab === tab && v.kind === kind).sort((a, b) => b.version - a.version),
    [versions, tab, kind],
  );

  useEffect(() => {
    if (!selectedId) {
      setVersionBody("");
      return;
    }
    setLoading(true);
    fetchVersion({ data: { id: selectedId } })
      .then((r) => setVersionBody(r?.content_md ?? ""))
      .catch((e) => toast.error(e instanceof Error ? e.message : "Failed to load version"))
      .finally(() => setLoading(false));
  }, [selectedId, fetchVersion]);

  const diff = useMemo(() => {
    if (!versionBody && !currentContent) return [];
    return diffLines(versionBody || "", currentContent || "");
  }, [versionBody, currentContent]);

  const restore = async () => {
    if (!selectedId) return;
    try {
      await doRestore({ data: { version_id: selectedId } });
      toast.success("Version restored");
      setOpen(false);
      onRestored?.();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Restore failed");
    }
  };

  if (items.length === 0) return null;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm">
          <History className="size-3.5 mr-1.5" />
          History ({items.length})
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-5xl max-h-[85vh] p-0 overflow-hidden">
        <DialogHeader className="px-5 py-3 border-b border-border">
          <DialogTitle className="text-sm font-semibold flex items-center gap-2">
            <GitCompare className="size-4 text-primary" />
            Version history — {tab} / {kind}
          </DialogTitle>
        </DialogHeader>
        <div className="grid grid-cols-[260px_1fr] h-[70vh]">
          {/* Sidebar */}
          <aside className="border-r border-border bg-card/40">
            <ScrollArea className="h-full">
              <ul className="p-2 space-y-1">
                {items.map((v) => {
                  const active = v.id === selectedId;
                  return (
                    <li key={v.id}>
                      <button
                        onClick={() => setSelectedId(v.id)}
                        className={`w-full text-left rounded-md border px-3 py-2 transition ${
                          active
                            ? "border-primary/50 bg-primary/10"
                            : "border-border bg-background hover:bg-card"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-xs">v{v.version}</span>
                          <Badge variant="outline" className="font-mono text-[10px] uppercase">
                            {v.source ?? "auto"}
                          </Badge>
                        </div>
                        <div className="text-[11px] text-muted-foreground mt-1">
                          {new Date(v.created_at).toLocaleString()}
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </ScrollArea>
          </aside>

          {/* Diff */}
          <section className="flex flex-col min-w-0">
            <div className="flex items-center justify-between px-4 py-2 border-b border-border bg-background/50">
              <div className="text-xs text-muted-foreground font-mono">
                {selectedId ? "// version → current" : "// select a version to diff"}
              </div>
              <Button size="sm" onClick={restore} disabled={!selectedId || loading}>
                <RotateCcw className="size-3.5 mr-1.5" />
                Restore this version
              </Button>
            </div>
            <ScrollArea className="flex-1">
              {selectedId ? (
                loading ? (
                  <div className="p-6 text-xs text-muted-foreground font-mono">// loading diff…</div>
                ) : (
                  <pre className="text-xs font-mono leading-relaxed p-4 whitespace-pre-wrap break-words">
                    {diff.map((part, i) => {
                      const cls = part.added
                        ? "bg-primary/15 text-primary"
                        : part.removed
                        ? "bg-destructive/15 text-destructive line-through"
                        : "text-muted-foreground";
                      const prefix = part.added ? "+ " : part.removed ? "- " : "  ";
                      return (
                        <span key={i} className={`block ${cls}`}>
                          {part.value
                            .split("\n")
                            .filter((l, idx, arr) => !(idx === arr.length - 1 && l === ""))
                            .map((l) => prefix + l)
                            .join("\n")}
                        </span>
                      );
                    })}
                  </pre>
                )
              ) : (
                <div className="p-6 text-xs text-muted-foreground font-mono">
                  // pick a version on the left to compare with current
                </div>
              )}
            </ScrollArea>
          </section>
        </div>
      </DialogContent>
    </Dialog>
  );
}
