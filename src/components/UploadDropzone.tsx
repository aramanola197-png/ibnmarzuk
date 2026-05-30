import { useCallback, useState } from "react";
import { useDropzone } from "react-dropzone";
import { supabase } from "@/integrations/supabase/client";
import { useServerFn } from "@tanstack/react-start";
import { registerUpload } from "@/lib/uploads.functions";
import { FileText, Image as ImageIcon, Loader2, X } from "lucide-react";
import { toast } from "sonner";

export interface UploadedFile {
  id: string;
  name: string;
  preview: string;
}

interface Props {
  value: UploadedFile[];
  onChange: (files: UploadedFile[]) => void;
  max?: number;
}

const MAX_SIZE = 20 * 1024 * 1024;

export function UploadDropzone({ value, onChange, max = 5 }: Props) {
  const register = useServerFn(registerUpload);
  const [uploading, setUploading] = useState(false);

  const onDrop = useCallback(
    async (accepted: File[]) => {
      if (value.length + accepted.length > max) {
        toast.error(`Max ${max} files`);
        return;
      }
      setUploading(true);
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) throw new Error("Not signed in");

        const next: UploadedFile[] = [];
        for (const file of accepted) {
          if (file.size > MAX_SIZE) {
            toast.error(`${file.name} exceeds 20MB`);
            continue;
          }
          const path = `${user.id}/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
          const { error: upErr } = await supabase.storage
            .from("uploads")
            .upload(path, file, { contentType: file.type, upsert: false });
          if (upErr) {
            toast.error(`${file.name}: ${upErr.message}`);
            continue;
          }
          const { id, preview } = await register({
            data: { path, mime: file.type, size: file.size, original_name: file.name },
          });
          next.push({ id, name: file.name, preview });
        }
        onChange([...value, ...next]);
        if (next.length) toast.success(`Ingested ${next.length} file${next.length > 1 ? "s" : ""}`);
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Upload failed");
      } finally {
        setUploading(false);
      }
    },
    [value, onChange, max, register],
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      "application/pdf": [".pdf"],
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document": [".docx"],
      "image/png": [".png"],
      "image/jpeg": [".jpg", ".jpeg"],
      "image/webp": [".webp"],
    },
    maxSize: MAX_SIZE,
    disabled: uploading || value.length >= max,
  });

  return (
    <div className="space-y-2">
      <div
        {...getRootProps()}
        className={`rounded-lg border-2 border-dashed p-4 text-center cursor-pointer transition-colors ${
          isDragActive ? "border-primary bg-primary/5" : "border-border hover:border-primary/40"
        } ${uploading ? "opacity-50" : ""}`}
      >
        <input {...getInputProps()} />
        <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground font-mono">
          {uploading ? (
            <>
              <Loader2 className="size-3.5 animate-spin" /> Extracting…
            </>
          ) : (
            <>PDF · DOCX · PNG · JPG — drop or click ({value.length}/{max})</>
          )}
        </div>
      </div>
      {value.length > 0 && (
        <ul className="space-y-1">
          {value.map((f) => (
            <li
              key={f.id}
              className="flex items-center gap-2 rounded-md border border-border bg-background/50 px-2.5 py-1.5 text-xs"
            >
              {f.name.match(/\.(png|jpg|jpeg|webp)$/i) ? (
                <ImageIcon className="size-3.5 text-primary" />
              ) : (
                <FileText className="size-3.5 text-primary" />
              )}
              <span className="font-mono truncate flex-1">{f.name}</span>
              <button
                onClick={() => onChange(value.filter((x) => x.id !== f.id))}
                className="text-muted-foreground hover:text-destructive"
                aria-label="Remove"
              >
                <X className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
