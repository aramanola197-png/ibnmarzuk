// GitHub public REST helpers (unauthenticated; 60 req/hr/IP).

const GH = "https://api.github.com";

const KEY_FILES = [
  "package.json",
  "pyproject.toml",
  "Cargo.toml",
  "go.mod",
  "requirements.txt",
  "tsconfig.json",
  "next.config.js",
  "vite.config.ts",
  "src/index.ts",
  "src/main.ts",
  "src/main.tsx",
  "src/App.tsx",
  "index.js",
  "main.py",
  "app.py",
  "ARCHITECTURE.md",
  "CONTRIBUTING.md",
];

export interface GithubBundle {
  owner: string;
  repo: string;
  branch: string;
  description: string | null;
  stars: number;
  language: string | null;
  topics: string[];
  readme: string;
  tree: string[];
  files: Array<{ path: string; content: string }>;
}

export function parseGithubUrl(url: string): { owner: string; repo: string; branch?: string } | null {
  const m = url.match(
    /github\.com\/([^/\s]+)\/([^/\s#?]+?)(?:\.git)?(?:\/(?:tree|blob)\/([^/\s#?]+))?(?:[/#?].*)?$/i,
  );
  if (!m) return null;
  return { owner: m[1], repo: m[2], branch: m[3] };
}

async function gh(path: string): Promise<Response> {
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
  };
  const token = process.env.GITHUB_TOKEN;
  if (token) headers.Authorization = `Bearer ${token}`;
  return fetch(`${GH}${path}`, { headers });
}

export async function fetchGithubBundle(url: string): Promise<GithubBundle> {
  const parsed = parseGithubUrl(url);
  if (!parsed) throw new Error("Not a valid GitHub URL");
  const { owner, repo } = parsed;

  const repoRes = await gh(`/repos/${owner}/${repo}`);
  if (!repoRes.ok) {
    if (repoRes.status === 404) throw new Error(`Repo ${owner}/${repo} not found or private`);
    if (repoRes.status === 403) throw new Error("GitHub rate limit reached. Try again in an hour.");
    throw new Error(`GitHub error ${repoRes.status}`);
  }
  const repoData = (await repoRes.json()) as {
    description: string | null;
    stargazers_count: number;
    language: string | null;
    topics?: string[];
    default_branch: string;
  };
  const branch = parsed.branch ?? repoData.default_branch;

  // README
  let readme = "";
  try {
    const readmeRes = await gh(`/repos/${owner}/${repo}/readme`);
    if (readmeRes.ok) {
      const r = (await readmeRes.json()) as { content?: string; encoding?: string };
      if (r.content && r.encoding === "base64") {
        readme = atob(r.content.replace(/\n/g, "")).slice(0, 40000);
      }
    }
  } catch {
    // skip
  }

  // Tree
  let tree: string[] = [];
  try {
    const treeRes = await gh(`/repos/${owner}/${repo}/git/trees/${branch}?recursive=1`);
    if (treeRes.ok) {
      const t = (await treeRes.json()) as { tree?: Array<{ path: string; type: string }> };
      tree = (t.tree ?? [])
        .filter((n) => n.type === "blob")
        .map((n) => n.path)
        .slice(0, 500);
    }
  } catch {
    // skip
  }

  // Key files (cap total bytes)
  const files: Array<{ path: string; content: string }> = [];
  let budget = 200_000;
  for (const candidate of KEY_FILES) {
    if (budget <= 0) break;
    if (!tree.includes(candidate)) continue;
    try {
      const fileRes = await gh(`/repos/${owner}/${repo}/contents/${candidate}?ref=${branch}`);
      if (!fileRes.ok) continue;
      const f = (await fileRes.json()) as { content?: string; encoding?: string };
      if (f.content && f.encoding === "base64") {
        const decoded = atob(f.content.replace(/\n/g, "")).slice(0, Math.min(20_000, budget));
        files.push({ path: candidate, content: decoded });
        budget -= decoded.length;
      }
    } catch {
      // skip individual file failures
    }
  }

  return {
    owner,
    repo,
    branch,
    description: repoData.description,
    stars: repoData.stargazers_count,
    language: repoData.language,
    topics: repoData.topics ?? [],
    readme,
    tree,
    files,
  };
}

export function bundleToMarkdown(b: GithubBundle): string {
  const treePreview = b.tree.slice(0, 80).join("\n");
  const filesMd = b.files
    .map(
      (f) =>
        `### \`${f.path}\`\n\n\`\`\`\n${f.content.slice(0, 4000)}${f.content.length > 4000 ? "\n…(truncated)" : ""}\n\`\`\``,
    )
    .join("\n\n");
  return `# ${b.owner}/${b.repo}

**Branch:** \`${b.branch}\`  ·  **Stars:** ${b.stars}  ·  **Language:** ${b.language ?? "n/a"}

${b.description ?? "_No description_"}

${b.topics.length ? `**Topics:** ${b.topics.map((t) => `\`${t}\``).join(", ")}` : ""}

## README

${b.readme || "_No README found_"}

## File Tree (first 80)

\`\`\`
${treePreview}${b.tree.length > 80 ? `\n…and ${b.tree.length - 80} more` : ""}
\`\`\`

## Key Files

${filesMd || "_No key files identified_"}
`;
}
