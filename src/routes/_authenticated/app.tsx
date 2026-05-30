import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card } from "@/components/ui/card";
import { createProject, executeProject } from "@/lib/projects.functions";
import { toast } from "sonner";
import { ArrowRight, FileText, Github, Globe, Lightbulb, Sparkles, Trophy, Briefcase, Code2 } from "lucide-react";

export const Route = createFileRoute("/_authenticated/app")({
  head: () => ({ meta: [{ title: "Command Center — APEX OS" }] }),
  component: CommandCenter,
});

const PROJECT_TYPES = [
  { value: "auto", label: "Auto-detect", icon: Sparkles },
  { value: "bounty", label: "Bounty", icon: Trophy },
  { value: "hackathon", label: "Hackathon", icon: Sparkles },
  { value: "client", label: "Client Work", icon: Briefcase },
  { value: "startup", label: "Startup Idea", icon: Lightbulb },
  { value: "content", label: "Content", icon: FileText },
  { value: "code", label: "Code", icon: Code2 },
] as const;

const EXAMPLES = [
  { kind: "bounty", text: "Build a voting DAO for Solana with quadratic voting and on-chain proposals." },
  { kind: "startup", text: "AI-powered code review tool that auto-fixes security vulnerabilities in pull requests." },
  { kind: "hackathon", text: "https://devpost.com/hackathons — turn the next AI agent track into a winning submission." },
  { kind: "client", text: "Marketing site redesign for a fintech startup targeting SMB lending. Tone: trust + speed." },
];

function CommandCenter() {
  const navigate = useNavigate();
  const create = useServerFn(createProject);
  const execute = useServerFn(executeProject);
  const [input, setInput] = useState("");
  const [type, setType] = useState<(typeof PROJECT_TYPES)[number]["value"]>("auto");
  const [submitting, setSubmitting] = useState(false);

  const detectKind = (s: string): "url" | "github" | "text" => {
    const t = s.trim();
    if (/^https?:\/\/(www\.)?github\.com\//i.test(t)) return "github";
    if (/^https?:\/\//i.test(t)) return "url";
    return "text";
  };

  const submit = async () => {
    if (!input.trim() || input.trim().length < 8) {
      toast.error("Give APEX at least a sentence to work with.");
      return;
    }
    setSubmitting(true);
    try {
      const { id } = await create({
        data: {
          type,
          input_kind: detectKind(input),
          input_payload: input.trim(),
        },
      });
      toast.success("Project created — executing…");
      navigate({ to: "/projects/$id", params: { id } });
      // fire and forget — the workspace polls runs
      execute({ data: { id } }).catch((e) => {
        toast.error(e instanceof Error ? e.message : "Execution failed");
      });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to create project");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative min-h-[calc(100vh-3.5rem)]">
      <div className="absolute inset-0 grid-bg opacity-30 pointer-events-none" aria-hidden />
      <div className="relative mx-auto max-w-4xl px-6 py-16">
        <div className="text-center mb-10">
          <p className="font-mono text-xs text-primary mb-3 tracking-wider">// APEX COMMAND CENTER</p>
          <h1 className="text-4xl md:text-5xl font-bold tracking-tight text-balance">
            What are we executing today?
          </h1>
          <p className="mt-3 text-muted-foreground">
            Drop a bounty, URL, idea, or brief. APEX runs the full pipeline.
          </p>
        </div>

        <Card className="border-primary/30 shadow-glow p-4 md:p-6 bg-card/80 backdrop-blur">
          <Textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Paste a bounty link, describe your startup idea, drop a brief, or share a GitHub repo URL…"
            className="min-h-32 resize-none border-0 bg-transparent text-base focus-visible:ring-0 focus-visible:ring-offset-0 p-0"
          />
          <div className="flex flex-wrap items-center justify-between gap-3 mt-4 pt-4 border-t border-border">
            <div className="flex items-center gap-2 flex-wrap">
              <Select value={type} onValueChange={(v) => setType(v as typeof type)}>
                <SelectTrigger className="h-9 w-44 bg-background">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PROJECT_TYPES.map((t) => (
                    <SelectItem key={t.value} value={t.value}>
                      <span className="flex items-center gap-2"><t.icon className="size-3.5" /> {t.label}</span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <div className="flex items-center gap-1 text-xs font-mono text-muted-foreground">
                <Globe className="size-3" /> URL
                <span>·</span>
                <Github className="size-3" /> Repo
                <span>·</span>
                <FileText className="size-3" /> Brief
              </div>
            </div>
            <Button onClick={submit} disabled={submitting} size="lg" className="shadow-glow">
              {submitting ? "Launching…" : "Execute"} <ArrowRight className="size-4 ml-1" />
            </Button>
          </div>
        </Card>

        <div className="mt-10">
          <p className="font-mono text-xs text-muted-foreground mb-3">// TRY AN EXAMPLE</p>
          <div className="grid sm:grid-cols-2 gap-3">
            {EXAMPLES.map((ex, i) => (
              <button
                key={i}
                onClick={() => setInput(ex.text)}
                className="text-left rounded-lg border border-border bg-card/50 p-4 hover:border-primary/40 hover:bg-card transition-colors"
              >
                <div className="font-mono text-[10px] uppercase text-primary mb-1.5">{ex.kind}</div>
                <div className="text-sm text-muted-foreground line-clamp-2">{ex.text}</div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
