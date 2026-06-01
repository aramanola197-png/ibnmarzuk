import { createFileRoute } from "@tanstack/react-router";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AGENTS } from "@/lib/agents";
import { Sparkles } from "lucide-react";

export const Route = createFileRoute("/_authenticated/agents")({
  head: () => ({ meta: [{ title: "Agents — APEX OS" }] }),
  component: AgentsPage,
});

function AgentsPage() {
  return (
    <div className="mx-auto max-w-6xl px-6 py-10">
      <div className="mb-8">
        <p className="font-mono text-xs text-primary tracking-wider">// APEX AGENTS</p>
        <h1 className="text-3xl font-bold tracking-tight mt-1">Your Execution Team</h1>
        <p className="text-muted-foreground text-sm mt-2 max-w-2xl">
          APEX routes each execution to the right experts automatically. You don't pick — they show up when the work needs them.
        </p>
      </div>
      <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
        {AGENTS.map((a) => (
          <Card key={a.id} className="p-5 hover:border-primary/40 transition-colors">
            <div className="flex items-start gap-3 mb-3">
              <div className="size-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                <Sparkles className="size-4 text-primary" />
              </div>
              <div className="min-w-0">
                <h3 className="font-semibold">{a.name}</h3>
                <p className="text-xs text-muted-foreground">{a.role}</p>
              </div>
            </div>
            <div className="space-y-3 text-xs">
              <Section label="Expertise">
                <div className="flex flex-wrap gap-1">
                  {a.expertise.map((e) => <Badge key={e} variant="outline" className="font-normal">{e}</Badge>)}
                </div>
              </Section>
              <Section label="Deliverables">
                <ul className="text-muted-foreground space-y-0.5 list-disc list-inside">
                  {a.deliverables.map((d) => <li key={d}>{d}</li>)}
                </ul>
              </Section>
              <Section label="Sample">
                <p className="text-muted-foreground italic">"{a.sample}"</p>
              </Section>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

function Section({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="font-mono text-[10px] uppercase text-muted-foreground mb-1">{label}</div>
      {children}
    </div>
  );
}
