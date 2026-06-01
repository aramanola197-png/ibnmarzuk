import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { createProject, executeProject } from "@/lib/projects.functions";
import { UploadDropzone, type UploadedFile } from "@/components/UploadDropzone";
import { toast } from "sonner";
import { ArrowRight, FileText, Github, Lightbulb, Sparkles, Trophy, Briefcase, Code2, Type, Compass, Hammer } from "lucide-react";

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
  { kind: "github", text: "https://github.com/vercel/next.js" },
  { kind: "hackathon", text: "https://devpost.com/hackathons — turn the next AI agent track into a winning submission." },
  { kind: "client", text: "Marketing site redesign for a fintech startup targeting SMB lending. Tone: trust + speed." },
];

type Mode = "text" | "github" | "upload";

function CommandCenter() {
  const navigate = useNavigate();
  const create = useServerFn(createProject);
  const execute = useServerFn(executeProject);
  const [mode, setMode] = useState<Mode>("text");
  const [execMode, setExecMode] = useState<"planning" | "build">("planning");
  const [input, setInput] = useState("");
  const [github, setGithub] = useState("");
  const [uploads, setUploads] = useState<UploadedFile[]>([]);
  const [type, setType] = useState<(typeof PROJECT_TYPES)[number]["value"]>("auto");
  const [submitting, setSubmitting] = useState(false);

  const detectKind = (s: string): "url" | "github" | "text" => {
    const t = s.trim();
    if (/github\.com\//i.test(t)) return "github";
    if (/^https?:\/\//i.test(t)) return "url";
    return "text";
  };

  const submit = async () => {
    let payload = "";
    let input_kind: "text" | "url" | "github" | "upload" = "text";

    if (mode === "github") {
      if (!/github\.com\//i.test(github)) {
        toast.error("Paste a valid GitHub URL");
        return;
      }
      payload = github.trim();
      input_kind = "github";
    } else if (mode === "upload") {
      if (uploads.length === 0) {
        toast.error("Upload at least one file");
        return;
      }
      payload = `Execute based on ${uploads.length} uploaded document(s): ${uploads.map((u) => u.name).join(", ")}.\n\n${input.trim()}`;
      input_kind = "upload";
    } else {
      if (!input.trim() || input.trim().length < 8) {
        toast.error("Give APEX at least a sentence to work with.");
        return;
      }
      payload = input.trim();
      input_kind = detectKind(input);
    }

    setSubmitting(true);
    try {
      const { id } = await create({
        data: {
          type,
          mode: execMode,
          input_kind,
          input_payload: payload,
          upload_ids: uploads.map((u) => u.id),
        },
      });
      toast.success("Project created — executing…");
      navigate({ to: "/projects/$id", params: { id } });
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
            Drop a brief, GitHub repo, or PDF/DOCX. APEX runs the full pipeline.
          </p>
        </div>

        {/* Execution mode selector */}
        <div className="mb-3 flex items-center justify-center gap-2">
          {([
            { id: "planning", label: "Planning Mode", icon: Compass, desc: "Research, analyze, recommend" },
            { id: "build", label: "Build Mode", icon: Hammer, desc: "Generate files, code, deliverables" },
          ] as const).map((m) => {
            const active = execMode === m.id;
            return (
              <button
                key={m.id}
                onClick={() => setExecMode(m.id)}
                className={`group flex items-center gap-2.5 rounded-lg border px-4 py-2.5 text-left transition-colors ${active ? "border-primary/60 bg-primary/10" : "border-border bg-card/40 hover:border-primary/30"}`}
              >
                <m.icon className={`size-4 ${active ? "text-primary" : "text-muted-foreground"}`} />
                <div>
                  <div className={`text-sm font-medium ${active ? "text-foreground" : "text-foreground"}`}>{m.label}</div>
                  <div className="text-[11px] text-muted-foreground">{m.desc}</div>
                </div>
              </button>
            );
          })}
        </div>

        <Card className="border-primary/30 shadow-glow p-4 md:p-6 bg-card/80 backdrop-blur">
          <Tabs value={mode} onValueChange={(v) => setMode(v as Mode)}>
            <TabsList className="bg-background border border-border">
              <TabsTrigger value="text"><Type className="size-3.5 mr-1.5" /> Brief</TabsTrigger>
              <TabsTrigger value="github"><Github className="size-3.5 mr-1.5" /> GitHub</TabsTrigger>
              <TabsTrigger value="upload"><FileText className="size-3.5 mr-1.5" /> Upload</TabsTrigger>
            </TabsList>
            <TabsContent value="text" className="mt-4">
              <Textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Paste a bounty link, describe your startup idea, or drop a client brief…"
                className="min-h-32 resize-none border-0 bg-transparent text-base focus-visible:ring-0 focus-visible:ring-offset-0 p-0"
              />
            </TabsContent>
            <TabsContent value="github" className="mt-4 space-y-3">
              <input
                value={github}
                onChange={(e) => setGithub(e.target.value)}
                placeholder="https://github.com/owner/repo"
                className="w-full bg-transparent border-0 text-base focus:outline-none font-mono"
              />
              <p className="text-xs text-muted-foreground">
                APEX will pull README, file tree, and key source files as execution context.
              </p>
            </TabsContent>
            <TabsContent value="upload" className="mt-4 space-y-3">
              <UploadDropzone value={uploads} onChange={setUploads} />
              <Textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Optional: extra instructions on what to do with these documents…"
                className="min-h-20 resize-none bg-background"
              />
            </TabsContent>
          </Tabs>

          <div className="flex flex-wrap items-center justify-between gap-3 mt-4 pt-4 border-t border-border">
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
            <Button onClick={submit} disabled={submitting} size="lg" className="shadow-glow">
              {submitting ? "Launching…" : "Execute"} <ArrowRight className="size-4 ml-1" />
            </Button>
          </div>
        </Card>

        {mode === "text" && (
          <div className="mt-10">
            <p className="font-mono text-xs text-muted-foreground mb-3">// TRY AN EXAMPLE</p>
            <div className="grid sm:grid-cols-2 gap-3">
              {EXAMPLES.map((ex, i) => (
                <button
                  key={i}
                  onClick={() => {
                    if (ex.kind === "github") {
                      setMode("github");
                      setGithub(ex.text);
                    } else {
                      setInput(ex.text);
                    }
                  }}
                  className="text-left rounded-lg border border-border bg-card/50 p-4 hover:border-primary/40 hover:bg-card transition-colors"
                >
                  <div className="font-mono text-[10px] uppercase text-primary mb-1.5">{ex.kind}</div>
                  <div className="text-sm text-muted-foreground line-clamp-2">{ex.text}</div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
