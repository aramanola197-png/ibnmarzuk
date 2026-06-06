# Vercel Deployment Setup

This project deploys to Vercel via GitHub Actions. Every push to any branch triggers a preview deployment. Pushes to `main` trigger a production deployment.

## Architecture

- **Dev / Lovable builds**: Standard `vite build` → outputs to `dist/`
- **Vercel builds**: `VERCEL=1` enables the Nitro adapter → outputs to `.vercel/output/` in the Build Output API format

## Required GitHub Secrets

Configure these in your GitHub repository settings: **Settings → Secrets and variables → Actions**.

### Vercel Credentials

| Secret | How to obtain |
|--------|---------------|
| `VERCEL_TOKEN` | Vercel Dashboard → Settings → Tokens → Create a new token |
| `VERCEL_ORG_ID` | Run `vercel teams ls` or find in `.vercel/project.json` after linking |
| `VERCEL_PROJECT_ID` | Found in `.vercel/project.json` after linking the project |

> **Quick setup**: Run `vercel link` locally in the project root. This creates `.vercel/project.json` containing both `orgId` and `projectId`. Add them as GitHub secrets.

### Application Environment Variables

| Secret | Value | Source |
|--------|-------|--------|
| `VITE_SUPABASE_URL` | `https://qajbqnpwnxiezrkmyeyc.supabase.co` | Your Supabase project settings → API |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | `sb_publishable_m5ShyUViwRHohSKUFt5Gzw_TY5Jcnsx` | Supabase project settings → API → `anon` / `public` key |
| `VITE_SUPABASE_PROJECT_ID` | `qajbqnpwnxiezrkmyeyc` | Supabase project settings → General |
| `SUPABASE_URL` | `https://qajbqnpwnxiezrkmyeyc.supabase.co` | Same as above |
| `SUPABASE_PUBLISHABLE_KEY` | Same as `VITE_SUPABASE_PUBLISHABLE_KEY` | Same as above |
| `SUPABASE_SERVICE_ROLE_KEY` | **Service Role Key** | Supabase project settings → API → `service_role` key (keep secret!) |
| `LOVABLE_API_KEY` | Your Lovable API key | Lovable project settings |
| `GITHUB_TOKEN` or `GH_PAT` | GitHub Personal Access Token | GitHub Settings → Developer settings → Personal access tokens |

> **Note on `GITHUB_TOKEN`**: GitHub Actions provides a default `GITHUB_TOKEN` scoped to the current repository. If your app needs access to external repositories, create a classic PAT with `repo` scope and store it as `GH_PAT`. The workflow uses `GH_PAT` if available, otherwise falls back to the default `GITHUB_TOKEN`.

## Deployment Behavior

| Event | Branch | Environment | URL Type |
|-------|--------|-------------|----------|
| Push | `main` | Production | Custom domain or `*.vercel.app` |
| Push | Any other | Preview | Unique per-branch/PR URL |
| Pull Request | Any | Preview | Unique per-PR URL |

## Manual Deployment

If you need to deploy manually from local:

```bash
# Ensure Vercel CLI is installed and project is linked
npm install -g vercel
vercel link

# Deploy preview
VERCEL=1 vercel

# Deploy production
VERCEL=1 vercel --prod
```

## Troubleshooting

### "404 NOT_FOUND" after deployment

- Verify `VERCEL=1` is set during build (the GitHub Actions workflow sets this automatically).
- Ensure the Nitro adapter is active: check the build logs for `.vercel/output/` generation.

### "Unauthorized" or missing env var errors

- Double-check all secrets are correctly set in GitHub repository settings.
- Server-side secrets (`SUPABASE_SERVICE_ROLE_KEY`, `LOVABLE_API_KEY`, `GITHUB_TOKEN`) must be available to the build environment.

### Build failures

- Ensure Node.js version compatibility: the project requires Node.js `>=22.0.0 <23.0.0`.
- The workflow uses Bun for dependency installation; verify `bun.lock` is committed.
