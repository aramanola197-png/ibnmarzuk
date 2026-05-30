import { extractText, getDocumentProxy } from "unpdf";
import mammoth from "mammoth";

export async function extractPdfText(buf: ArrayBuffer): Promise<{ text: string; pages: number }> {
  const pdf = await getDocumentProxy(new Uint8Array(buf));
  const { text, totalPages } = await extractText(pdf, { mergePages: true });
  return { text: Array.isArray(text) ? text.join("\n\n") : text, pages: totalPages };
}

export async function extractDocxText(buf: ArrayBuffer): Promise<{ text: string }> {
  const result = await mammoth.extractRawText({ buffer: Buffer.from(buf) });
  return { text: result.value };
}
