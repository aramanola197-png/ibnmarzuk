import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { extractPdfText, extractDocxText } from "./uploads.server";

const ALLOWED_MIME = [
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "image/png",
  "image/jpeg",
  "image/webp",
];

const RegisterInput = z.object({
  path: z.string().min(1).max(500),
  mime: z.string().min(1).max(200),
  size: z.number().int().min(1).max(20 * 1024 * 1024),
  original_name: z.string().min(1).max(300),
});

export const registerUpload = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => RegisterInput.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    if (!ALLOWED_MIME.includes(data.mime)) {
      throw new Error(`Unsupported file type: ${data.mime}`);
    }
    // Verify the path is scoped to the user's folder
    if (!data.path.startsWith(`${userId}/`)) {
      throw new Error("Invalid upload path");
    }

    // Download the file with the user's authenticated client (RLS enforces ownership)
    const { data: file, error: dlErr } = await supabase.storage.from("uploads").download(data.path);
    if (dlErr || !file) throw new Error(dlErr?.message ?? "Failed to read uploaded file");

    let extracted_text = "";
    let extracted_meta: Record<string, unknown> = {};
    try {
      const buf = await file.arrayBuffer();
      if (data.mime === "application/pdf") {
        const r = await extractPdfText(buf);
        extracted_text = r.text;
        extracted_meta = { pages: r.pages };
      } else if (data.mime.includes("wordprocessingml")) {
        const r = await extractDocxText(buf);
        extracted_text = r.text;
      } else if (data.mime.startsWith("image/")) {
        extracted_text = `[Image: ${data.original_name}]`;
        extracted_meta = { kind: "image" };
      }
    } catch (e) {
      extracted_text = `[Extraction failed: ${e instanceof Error ? e.message : String(e)}]`;
    }

    const { data: row, error } = await supabase
      .from("uploads")
      .insert({
        user_id: userId,
        path: data.path,
        mime: data.mime,
        size: data.size,
        original_name: data.original_name,
        extracted_text: extracted_text.slice(0, 200_000),
        extracted_meta: extracted_meta as never,
      })
      .select()
      .single();
    if (error) throw new Error(error.message);
    return { id: row.id, preview: extracted_text.slice(0, 500) };
  });
