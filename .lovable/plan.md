# APEX OS v1.1 — Ingestion, Streaming & Rendering

Four focused upgrades to the existing workspace. No schema-breaking changes; everything builds on current `projects`/`runs`/`artifacts` tables.

---

## 1. Markdown Rendering & Artifact Viewers

**Goal:** Each output tab (Research, Strategy, Development, Content, Submission) renders as a clean, styled document with copy/download actions instead of raw text.

- Add `react-markdown` + `remark-gfm` + `rehype-highlight` (code blocks, tables, task lists).
- Create `src/components/ArtifactViewer.tsx`:
  - Header: artifact title, kind badge, "Copy markdown", "Download .md", "Download .json" buttons.
  - Body: prose-styled markdown via Tailwind `prose` overrides matched to Carbon + Electric Mint theme (mono headings, mint links, dark code blocks).
  - JSON-only artifacts (e.g. structured research data) get a collapsible JSON tree viewer fallback.
- Replace the raw `<pre>` rendering in `src/routes/_authenticated/projects.$id.tsx` with `<ArtifactViewer>` per tab.
- Empty states per tab ("Strategy will appear here once Research completes").

---

## 2. GitHub Repository Ingest

**Goal:** Paste a GitHub URL (or detect one in pasted text) and APEX pulls README + file tree + key source files as context.

- Add `input_kind = 'github'` handling in `src/lib/projects.functions.ts`.
- New server fn `ingestGithubRepo(url)`:
  - Parse `github.com/{owner}/{repo}[/tree/{branch}]`.
  - Use unauthenticated GitHub REST API:
    - `GET /repos/{owner}/{repo}` → description, stars, language, default branch.
    - `GET /repos/{owner}/{repo}/readme` → decoded README.
    - `GET /repos/{owner}/{repo}/git/trees/{branch}?recursive=1` → file tree (capped at 500 entries).
    - Fetch up to ~15 key files (package.json, pyproject.toml, Cargo.toml, main entry points, top-level docs) capped at ~200KB total.
  - Return a normalized ingest bundle `{ summary, readme, tree, files[] }` stored as the first `artifact` (kind=`ingest`, tab=`research`).
- Command Center: auto-detect GitHub URLs in the textarea and show a "GitHub repo detected" chip; explicit "GitHub repo" tab in the input switcher.
- Pipeline stages receive the ingest bundle as additional context for the AI prompt.

**Deferred:** private repos / GitHub OAuth (v2), full source-bundle ZIP upload (covered by file upload below for `.zip` if user requests later).

---

## 3. Streaming Execution Updates

**Goal:** Right sidebar + active tab update live as each stage runs, instead of waiting for the whole pipeline.

- Enable Supabase Realtime on `runs` and `artifacts` tables (migration: `ALTER PUBLICATION supabase_realtime ADD TABLE ...`).
- Refactor `executeProject` so each stage:
  1. Inserts a `runs` row with `status='running'`, `started_at=now()`.
  2. Calls AI with streaming (Lovable AI Gateway supports SSE via OpenAI-compatible `stream: true`).
  3. Writes partial output to a draft artifact (UPSERT on `(project_id, tab, kind)` with `content_md` appended); finalizes on completion.
  4. Updates `runs` row to `status='done'` with `finished_at`.
- Client (`projects.$id.tsx`):
  - Subscribe to `runs` channel filtered by `project_id` → drive right-sidebar pipeline states (pending → running → done/error) with timing.
  - Subscribe to `artifacts` channel filtered by `project_id` → re-render `ArtifactViewer` content live; show a typing/pulse indicator on the currently-streaming tab.
- Add a migration for an artifact uniqueness constraint to support UPSERT: `UNIQUE (project_id, tab, kind)`.
- Add error surfacing: failed stage shows red state in sidebar with the `runs.error` message and a "Retry stage" button (calls a new `retryStage` server fn).

---

## 4. PDF / DOCX / Image Upload Ingest

**Goal:** Drop a PDF, DOCX, or image into the Command Center and APEX extracts text + structure as the input.

- **Storage:** Migration to create `uploads` bucket (private) + `uploads` table:
  - `id`, `user_id`, `project_id` (nullable until project created), `path`, `mime`, `size`, `original_name`, `extracted_text`, `extracted_meta jsonb`, `created_at`.
  - RLS: owner-only. Bucket policy: users can read/write under `{auth.uid()}/...`.
- **Client upload** in Command Center:
  - Dropzone (react-dropzone) accepting `.pdf`, `.docx`, `.png`, `.jpg`, `.webp`; max 20MB, 5 files per project.
  - Upload directly to Supabase Storage from the browser; insert `uploads` row.
  - Then call `createProject` with `input_kind='upload'` and `input_payload` referencing the upload IDs.
- **Server extraction** (`extractUpload` server fn, runs as part of Ingest stage):
  - PDF: use `unpdf` (pure-JS, Worker-compatible) to extract text per page.
  - DOCX: use `mammoth` (Worker-compatible) → markdown.
  - Images: send to `google/gemini-3-flash-preview` with vision input → description + extracted text (OCR).
  - Write extracted text back to `uploads.extracted_text` and into the ingest artifact.
- Pipeline prompts include extracted text as context alongside any pasted text.

**Validation:** reject >20MB files client-side; server re-validates `size` and `mime`.

---

## Technical Notes

**Files to add:**
- `src/components/ArtifactViewer.tsx`
- `src/components/UploadDropzone.tsx`
- `src/lib/github.server.ts` + `src/lib/github.functions.ts`
- `src/lib/uploads.server.ts` + `src/lib/uploads.functions.ts`
- `src/lib/streaming.server.ts` (SSE helper around Lovable AI Gateway)
- `src/hooks/useProjectRealtime.ts`

**Files to modify:**
- `src/lib/projects.functions.ts` — streaming pipeline, ingest dispatch by `input_kind`.
- `src/routes/_authenticated/app.tsx` — multi-modal input (text / GitHub / upload tabs).
- `src/routes/_authenticated/projects.$id.tsx` — ArtifactViewer + realtime subscriptions.
- `src/styles.css` — `.prose` overrides for Carbon + Electric Mint.

**Migrations (one combined):**
1. `CREATE TABLE public.uploads (...)` + GRANTs + RLS.
2. `INSERT INTO storage.buckets` for `uploads` (private) + storage policies scoped to `auth.uid()`.
3. `ALTER TABLE artifacts ADD CONSTRAINT artifacts_unique_tab UNIQUE (project_id, tab, kind);`
4. `ALTER PUBLICATION supabase_realtime ADD TABLE public.runs, public.artifacts;`
5. `ALTER TABLE public.runs REPLICA IDENTITY FULL;` + same for `artifacts`.

**Dependencies to add:** `react-markdown`, `remark-gfm`, `rehype-highlight`, `react-dropzone`, `unpdf`, `mammoth`.

---

## Build Order

1. Migration (uploads table, storage bucket, realtime, unique constraint).
2. ArtifactViewer + markdown styles → swap into workspace.
3. Streaming pipeline refactor + realtime hook → live updates working end-to-end with existing text input.
4. GitHub ingest (server fn + Command Center detection).
5. Upload ingest (dropzone, storage, extraction).
6. Polish: per-tab empty states, retry stage button, streaming indicators.

---

## Open Questions

1. **GitHub depth:** OK with unauthenticated API (60 req/hour per IP, public repos only) for v1, or want me to add a `GITHUB_TOKEN` secret now for higher limits + private repo support later?
2. **Streaming UX:** prefer token-by-token streaming (more "alive", more re-renders) or stage-by-stage updates (cheaper, smoother)?
3. **Uploads in v1:** keep at 5 files / 20MB each, or different limits?
