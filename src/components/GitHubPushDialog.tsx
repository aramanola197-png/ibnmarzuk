import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { getGithubStatus, pushProjectToGithub } from "@/lib/github.functions";
import { Github, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import { Link } from "@tanstack/react-router";

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  projectId: string;
  defaultName: string;
  onPushed?: (url: string) => void;
  canEdit?: boolean;
}

export function GitHubPushDialog({ open, onOpenChange, projectId, defaultName, onPushed, canEdit = true }: Props) {

  const status = useServerFn(getGithubStatus);
  const push = useServerFn(pushProjectToGithub);
  const { data: gh } = useQuery({ queryKey: ["gh-status"], queryFn: () => status(), enabled: open });
  const [name, setName] = useState(defaultName.toLowerCase().replace(/[^a-z0-9-]+/g, "-").slice(0, 60) || "apex-project");
  const [isPrivate, setIsPrivate] = useState(true);
  const [pushing, setPushing] = useState(false);

  const onPush = async () => {
    setPushing(true);
    try {
      const r = await push({ data: { project_id: projectId, repo_name: name, private: isPrivate } });
      toast.success(`Pushed ${r.files} files to ${r.repo_url}`);
      onPushed?.(r.repo_url);
      onOpenChange(false);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Push failed");
    } finally {
      setPushing(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><Github className="size-4" /> Push to GitHub</DialogTitle>
          <DialogDescription>Create a new repo and commit the generated files.</DialogDescription>
        </DialogHeader>
        {!canEdit ? (
          <div className="text-sm text-muted-foreground">
            You need the editor or owner role on this project to push to GitHub.
          </div>
        ) : !gh?.connected ? (
          <div className="text-sm space-y-3">
            <p>You need to connect GitHub first.</p>
            <Link to="/settings"><Button><Github className="size-4" /> Connect GitHub <ExternalLink className="size-3.5 ml-1" /></Button></Link>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="text-xs text-muted-foreground">Pushing as <span className="font-mono text-primary">@{gh.login}</span></div>
            <div className="space-y-1.5">
              <Label htmlFor="repo-name">Repository name</Label>
              <Input id="repo-name" value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <Checkbox checked={isPrivate} onCheckedChange={(v) => setIsPrivate(!!v)} />
              Private repository
            </label>
          </div>
        )}
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
          {canEdit && gh?.connected && <Button onClick={onPush} disabled={pushing || !name}>{pushing ? "Pushing…" : "Push to GitHub"}</Button>}
        </DialogFooter>

      </DialogContent>
    </Dialog>
  );
}
