import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
  listMemories,
  createMemory,
  deleteMemory,
  updateMemory,
} from "@/lib/memories.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Brain, Pin, PinOff, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/memory")({
  head: () => ({ meta: [{ title: "Memory Engine — APEX OS" }] }),
  component: MemoryPage,
});

const KINDS = ["preference", "brand", "style", "project_summary", "repo", "note"] as const;

function MemoryPage() {
  const qc = useQueryClient();
  const list = useServerFn(listMemories);
  const create = useServerFn(createMemory);
  const remove = useServerFn(deleteMemory);
  const update = useServerFn(updateMemory);

  const { data = [], isLoading } = useQuery({ queryKey: ["memories"], queryFn: () => list() });

  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<(typeof KINDS)[number]>("preference");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [filter, setFilter] = useState<string>("all");

  const createM = useMutation({
    mutationFn: () => create({ data: { kind, title, content } }),
    onSuccess: () => {
      toast.success("Memory saved");
      setTitle(""); setContent(""); setOpen(false);
      qc.invalidateQueries({ queryKey: ["memories"] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Failed"),
  });
  const delM = useMutation({
    mutationFn: (id: string) => remove({ data: { id } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["memories"] }),
  });
  const pinM = useMutation({
    mutationFn: (vars: { id: string; pinned: boolean }) =>
      update({ data: { id: vars.id, pinned: vars.pinned } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["memories"] }),
  });

  const filtered = filter === "all" ? data : data.filter((m) => m.kind === filter);

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <div className="flex items-start justify-between mb-6">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Brain className="size-5 text-primary" />
            <h1 className="text-xl font-semibold">Memory Engine</h1>
          </div>
          <p className="text-sm text-muted-foreground">
            What APEX remembers about you. Preferences, brand voice, prior project learnings — all reused by every future execution.
          </p>
        </div>
        <Button onClick={() => setOpen((v) => !v)}>
          <Plus className="size-4 mr-1.5" /> New memory
        </Button>
      </div>

      {open && (
        <div className="rounded-xl border border-border bg-card p-4 mb-6 space-y-3">
          <div className="flex gap-2">
            <Select value={kind} onValueChange={(v) => setKind(v as typeof kind)}>
              <SelectTrigger className="w-44 font-mono text-xs uppercase">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {KINDS.map((k) => <SelectItem key={k} value={k} className="font-mono text-xs uppercase">{k}</SelectItem>)}
              </SelectContent>
            </Select>
            <Input placeholder="Title" value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <Textarea
            placeholder="What should APEX remember? (e.g. 'Always use TypeScript + Tailwind', 'Brand voice: bold, technical, no fluff')"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            rows={4}
          />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={() => createM.mutate()} disabled={!title || !content || createM.isPending}>
              {createM.isPending ? "Saving…" : "Save memory"}
            </Button>
          </div>
        </div>
      )}

      <div className="flex items-center gap-2 mb-4">
        <span className="font-mono text-[10px] uppercase text-muted-foreground">// filter</span>
        {(["all", ...KINDS] as const).map((k) => (
          <button
            key={k}
            onClick={() => setFilter(k)}
            className={`font-mono text-[10px] uppercase px-2 py-1 rounded border transition ${
              filter === k ? "border-primary/50 bg-primary/10 text-primary" : "border-border text-muted-foreground hover:bg-card"
            }`}
          >
            {k}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="font-mono text-xs text-muted-foreground">// loading memories…</div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-12 text-center">
          <div className="font-mono text-xs text-muted-foreground">// no memories in this view yet</div>
        </div>
      ) : (
        <ul className="space-y-3">
          {filtered.map((m) => (
            <li key={m.id} className="rounded-xl border border-border bg-card p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <Badge variant="outline" className="font-mono text-[10px] uppercase">{m.kind}</Badge>
                    {m.pinned && <Pin className="size-3 text-primary" />}
                    <h3 className="font-semibold text-sm truncate">{m.title}</h3>
                  </div>
                  <p className="text-sm text-muted-foreground whitespace-pre-wrap line-clamp-6">{m.content}</p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <Button variant="ghost" size="sm" onClick={() => pinM.mutate({ id: m.id, pinned: !m.pinned })}>
                    {m.pinned ? <PinOff className="size-3.5" /> : <Pin className="size-3.5" />}
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => delM.mutate(m.id)}>
                    <Trash2 className="size-3.5 text-destructive" />
                  </Button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
