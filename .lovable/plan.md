# APEX OS v1 — Build Plan

Position: **"Your AI Execution Team."** Users delegate work and receive execution-ready deliverables, not chat.

## Scope (v1)

Three engines only: **Research**, **Content**, **Code**. Design/Video/Autonomous deferred to v2–v4.

## Architecture

- **Stack:** TanStack Start (existing), Tailwind, shadcn, Lovable Cloud (auth + DB + storage), Lovable AI Gateway (`google/gemini-3-flash-preview` default).
- **Auth:** Email/password + Google (native). GitHub via Supabase dashboard toggle (user enables). Wallet Connect deferred — flag as "coming soon" in v1 to avoid scope creep.
- **Persistence:** projects, runs, artifacts, uploads in Cloud DB; files in Cloud Storage.

## Routes

```text
/                       Landing (public)
/login                  Auth (email + Google + GitHub)
/_authenticated/
  app                   Command Center (new execution entry)
  projects              Projects list (sidebar default)
  projects/$id          Workspace (center + right sidebar + tabs)
  assets                Saved Assets
  settings
```

Sidebar categories (filtered views of projects): Active, Bounties, Hackathons, Client Work, Content, Startup Ideas, Saved Assets.

## Landing Page

Sections: Hero ("Your AI Execution Team" + "Start Executing" CTA), Features (3 engines), How It Works (Input → Analyze → Execute → Deliver), Use Cases (bounties, hackathons, client work, startups, content), Pricing (Free / Pro / Team — placeholder tiers), Testimonials, FAQ, Final CTA. Distinct route per major section is overkill for a marketing page — keep single `/` with anchor nav but give it strong head() SEO.

## Command Center (`/app`)

Top: **"What are we executing today?"** Multi-modal input:
- Paste text / URL
- Upload PDF, DOCX, image
- GitHub repo URL
- Project brief upload

Below input: project type selector (Bounty / Hackathon / Client / Startup / Content / Code / Auto-detect). Submit → creates a Project row, navigates to `/projects/$id`.

## Workspace (`/projects/$id`)

Three-pane layout:

- **Left:** Sidebar (projects nav, persistent).
- **Center:** Input recap + Output tabs (Research, Strategy, Design [locked v2], Development, Content, Submission). Each tab shows generated artifacts with copy/download/regenerate.
- **Right:** Execution Status pipeline with live states (Pending / Running / Complete / Failed) for: Research, Strategy, Architecture, Content, Audit.

## Execution Pipeline (server)

`createServerFn` orchestrator per project:
1. **Ingest** — parse input (URL fetch, PDF/DOCX parse, GitHub README fetch).
2. **Research Engine** — market/competitor/opportunity analysis via AI Gateway, structured output (Zod).
3. **Strategy** — positioning + winning approach.
4. **Code Engine** — PRD, architecture, file tree, deployment plan.
5. **Content Engine** — README, thread, article, docs, submission pitch.
6. **Audit** — risk/quality pass.

Each step writes an `artifact` row (type, tab, content, status). Right sidebar polls / subscribes to status. Use streaming where it improves UX (Research + Content tabs).

## Data Model

```text
profiles(id, display_name, avatar_url)
projects(id, user_id, title, type, input_kind, input_payload, status, created_at)
runs(id, project_id, stage, status, started_at, finished_at, error)
artifacts(id, project_id, tab, kind, title, content_md, content_json, created_at)
uploads(id, project_id, storage_path, mime, size)
```

RLS: owner-only on all tables. `user_roles` table + `has_role()` (admin role reserved, unused v1).

## What's Deferred

- Wallet Connect auth (label "coming soon")
- Design tab (locked, v2)
- Video tab (v3)
- Autonomous multi-agent + opportunity monitoring (v4)
- Real payments / Stripe (pricing page is informational only)

## Build Order

1. Enable Lovable Cloud + auth (email + Google), profiles, RLS.
2. Landing page (`/`) with full sections + SEO.
3. `/login` with redirect-back.
4. DB schema (projects, runs, artifacts, uploads) + storage bucket.
5. App shell: sidebar + topbar under `_authenticated`.
6. Command Center input (text/URL first; file uploads next).
7. Workspace three-pane shell with tabs + status pipeline UI.
8. Execution server fns: Research → Strategy → Code → Content → Audit, streaming Research as proof of life.
9. Artifact rendering (markdown, copy, download, regenerate).
10. Projects list + sidebar filtering.

## Open Questions

1. **Wallet Connect** in v1 or defer? (I recommend defer; large scope for low v1 value.)
2. **Pricing tiers** — do you want real Stripe checkout in v1 or a "Join waitlist" CTA on pricing?
3. **GitHub repo ingest depth** — README + file tree only, or full code analysis (slower, more credits)?
4. **Default project type** when user just pastes text — auto-detect via AI, or force them to pick?
