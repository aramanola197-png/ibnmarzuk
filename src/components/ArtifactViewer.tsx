import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";
import "highlight.js/styles/github-dark.css";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Copy, Download, Loader2 } from "lucide-react";
import { toast } from "sonner";

interface Props {
  title: string;
  kind: string;
  content: string;
  streaming?: boolean;
  history?: React.ReactNode;
}

export function ArtifactViewer({ title, kind, content, streaming, history }: Props) {
  const copy = async () => {
    await navigator.clipboard.writeText(content);
    toast.success("Copied markdown");
  };
  const download = (ext: "md" | "json") => {
    const blob = new Blob(
      [ext === "json" ? JSON.stringify({ title, kind, content }, null, 2) : content],
      { type: ext === "json" ? "application/json" : "text/markdown" },
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="rounded-xl border border-border bg-card overflow-hidden">
      <div className="flex items-center justify-between gap-3 px-5 py-3 border-b border-border bg-background/50">
        <div className="flex items-center gap-2 min-w-0">
          {streaming && <Loader2 className="size-3.5 text-primary animate-spin shrink-0" />}
          <h3 className="font-semibold text-sm truncate">{title}</h3>
          <Badge variant="outline" className="font-mono text-[10px] uppercase shrink-0">{kind}</Badge>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {history}
          <Button variant="ghost" size="sm" onClick={copy}>
            <Copy className="size-3.5 mr-1.5" /> Copy
          </Button>
          <Button variant="ghost" size="sm" onClick={() => download("md")}>
            <Download className="size-3.5 mr-1.5" /> .md
          </Button>
          <Button variant="ghost" size="sm" onClick={() => download("json")}>
            <Download className="size-3.5 mr-1.5" /> .json
          </Button>
        </div>
      </div>
      <div className="p-6 max-h-[700px] overflow-auto apex-prose">
        {content ? (
          <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeHighlight]}>
            {content}
          </ReactMarkdown>
        ) : (
          <p className="font-mono text-xs text-muted-foreground">// streaming…</p>
        )}
      </div>
    </div>
  );
}
