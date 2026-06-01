import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Github, Check } from "lucide-react";
import { toast } from "sonner";
import { getGithubStatus, saveGithubPat, disconnectGithub } from "@/lib/github.functions";

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => ({ meta: [{ title: "Settings — APEX OS" }] }),
  component: SettingsPage,
});

function SettingsPage() {
  const status = useServerFn(getGithubStatus);
  const save = useServerFn(saveGithubPat);
  const disconnect = useServerFn(disconnectGithub);
  const { data, refetch } = useQuery({ queryKey: ["gh-status"], queryFn: () => status() });
  const [token, setToken] = useState("");
  const [saving, setSaving] = useState(false);

  const onSave = async () => {
    if (!token.trim()) return;
    setSaving(true);
    try {
      const r = await save({ data: { token: token.trim() } });
      toast.success(`Connected as @${r.login}`);
      setToken("");
      refetch();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-6 py-10">
      <h1 className="text-3xl font-bold tracking-tight mb-1">Settings</h1>
      <p className="text-muted-foreground text-sm mb-8">Connect the services APEX needs to ship your work.</p>

      <Card className="p-6">
        <div className="flex items-start justify-between gap-4 mb-4">
          <div className="flex items-center gap-3">
            <div className="size-10 rounded-lg bg-foreground text-background flex items-center justify-center">
              <Github className="size-5" />
            </div>
            <div>
              <h3 className="font-semibold">GitHub</h3>
              <p className="text-xs text-muted-foreground">Push generated projects directly to a real repo.</p>
            </div>
          </div>
          {data?.connected && (
            <Badge className="bg-primary/15 text-primary border-primary/30"><Check className="size-3 mr-1" /> Connected</Badge>
          )}
        </div>

        {data?.connected ? (
          <div className="space-y-3">
            <div className="text-sm">
              Signed in as <span className="font-mono text-primary">@{data.login}</span>
              {data.name ? <span className="text-muted-foreground"> · {data.name}</span> : null}
            </div>
            <Button variant="outline" onClick={async () => {
              await disconnect();
              toast.success("Disconnected");
              refetch();
            }}>Disconnect</Button>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="text-xs text-muted-foreground">
              Create a Personal Access Token with <code className="font-mono text-foreground">repo</code> scope at{" "}
              <a href="https://github.com/settings/tokens/new?scopes=repo&description=APEX%20OS" target="_blank" rel="noreferrer" className="text-primary underline">github.com/settings/tokens</a>, then paste it below.
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pat">Personal Access Token</Label>
              <Input id="pat" type="password" value={token} onChange={(e) => setToken(e.target.value)} placeholder="ghp_…" />
            </div>
            <Button onClick={onSave} disabled={saving || !token.trim()}>{saving ? "Verifying…" : "Connect GitHub"}</Button>
          </div>
        )}
      </Card>
    </div>
  );
}
