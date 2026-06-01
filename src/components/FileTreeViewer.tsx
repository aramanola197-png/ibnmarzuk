import { useMemo, useState } from "react";
import JSZip from "jszip";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Copy, Download, FileCode, Folder, FolderOpen, Github, Package } from "lucide-react";
import { toast } from "sonner";

export interface CodeFile {
  path: string;
  content: string;
  language?: string;
}

interface Props {
  projectName: string;
  files: CodeFile[];
  onPushToGithub?: () => void;
}

type Node =
  | { type: "file"; name: string; path: string; file: CodeFile }
  | { type: "dir"; name: string; path: string; children: Node[] };

function buildTree(files: CodeFile[]): Node[] {
  const root: Node[] = [];
  for (const f of files) {
    const parts = f.path.split("/").filter(Boolean);
    let level = root;
    let pathSoFar = "";
    parts.forEach((part, i) => {
      pathSoFar = pathSoFar ? `${pathSoFar}/${part}` : part;
      const isLeaf = i === parts.length - 1;
      const existing = level.find((n) => n.name === part);
      if (existing) {
        if (existing.type === "dir") level = existing.children;
        return;
      }
      if (isLeaf) {
        level.push({ type: "file", name: part, path: pathSoFar, file: f });
      } else {
        const dir: Node = { type: "dir", name: part, path: pathSoFar, children: [] };
        level.push(dir);
        level = dir.children;
      }
    });
  }
  // sort: dirs first, then files alpha
  const sort = (nodes: Node[]) => {
    nodes.sort((a, b) => {
      if (a.type !== b.type) return a.type === "dir" ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
    nodes.forEach((n) => n.type === "dir" && sort(n.children));
  };
  sort(root);
  return root;
}

export function FileTreeViewer({ projectName, files, onPushToGithub }: Props) {
  const tree = useMemo(() => buildTree(files), [files]);
  const [selected, setSelected] = useState<CodeFile | null>(files[0] ?? null);

  const downloadZip = async () => {
    const zip = new JSZip();
    files.forEach((f) => zip.file(f.path, f.content));
    const blob = await zip.generateAsync({ type: "blob" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${projectName.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "project"}.zip`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Project zipped");
  };

  return (
    <div className="rounded-xl border border-border bg-card overflow-hidden">
      <div className="flex items-center justify-between px-5 py-3 border-b border-border bg-background/50">
        <div className="flex items-center gap-2">
          <Package className="size-3.5 text-primary" />
          <h3 className="font-semibold text-sm">{projectName}</h3>
          <Badge variant="outline" className="font-mono text-[10px] uppercase">{files.length} files</Badge>
        </div>
        <div className="flex items-center gap-1">
          {onPushToGithub && (
            <Button variant="outline" size="sm" onClick={onPushToGithub}>
              <Github className="size-3.5 mr-1.5" /> Push to GitHub
            </Button>
          )}
          <Button variant="ghost" size="sm" onClick={downloadZip}>
            <Download className="size-3.5 mr-1.5" /> Download .zip
          </Button>
        </div>
      </div>
      <div className="grid grid-cols-[260px_1fr] min-h-[420px] max-h-[640px]">
        <div className="border-r border-border bg-background/30 overflow-auto p-2 text-sm">
          {tree.map((node) => (
            <TreeNode key={node.path} node={node} depth={0} selected={selected} onSelect={setSelected} />
          ))}
        </div>
        <div className="flex flex-col min-w-0">
          {selected ? (
            <>
              <div className="flex items-center justify-between px-4 py-2 border-b border-border bg-background/40">
                <div className="font-mono text-xs truncate">{selected.path}</div>
                <div className="flex items-center gap-1">
                  <Button variant="ghost" size="sm" onClick={async () => {
                    await navigator.clipboard.writeText(selected.content);
                    toast.success("File copied");
                  }}>
                    <Copy className="size-3.5 mr-1.5" /> Copy
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => {
                    const blob = new Blob([selected.content], { type: "text/plain" });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement("a");
                    a.href = url;
                    a.download = selected.path.split("/").pop() ?? "file.txt";
                    a.click();
                    URL.revokeObjectURL(url);
                  }}>
                    <Download className="size-3.5 mr-1.5" /> Download
                  </Button>
                </div>
              </div>
              <pre className="flex-1 overflow-auto p-4 text-xs font-mono leading-relaxed bg-background/60 whitespace-pre">
                {selected.content}
              </pre>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center text-muted-foreground text-sm">
              Select a file
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function TreeNode({
  node, depth, selected, onSelect,
}: { node: Node; depth: number; selected: CodeFile | null; onSelect: (f: CodeFile) => void }) {
  const [open, setOpen] = useState(depth < 2);
  if (node.type === "file") {
    const isActive = selected?.path === node.file.path;
    return (
      <button
        onClick={() => onSelect(node.file)}
        className={`w-full flex items-center gap-1.5 px-2 py-1 rounded text-left hover:bg-accent/60 ${isActive ? "bg-accent text-foreground" : "text-muted-foreground"}`}
        style={{ paddingLeft: 8 + depth * 12 }}
      >
        <FileCode className="size-3.5 shrink-0" />
        <span className="truncate text-xs">{node.name}</span>
      </button>
    );
  }
  return (
    <div>
      <button
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center gap-1.5 px-2 py-1 rounded text-left hover:bg-accent/60 text-foreground"
        style={{ paddingLeft: 8 + depth * 12 }}
      >
        {open ? <FolderOpen className="size-3.5 text-primary shrink-0" /> : <Folder className="size-3.5 text-primary shrink-0" />}
        <span className="truncate text-xs font-medium">{node.name}</span>
      </button>
      {open && node.children.map((c) => (
        <TreeNode key={c.path} node={c} depth={depth + 1} selected={selected} onSelect={onSelect} />
      ))}
    </div>
  );
}
