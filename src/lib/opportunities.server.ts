// Server-only helpers for fetching public opportunity feeds.
// Each source returns a normalized OppDraft array.

export interface OppDraft {
  source: string;
  external_id: string;
  kind: "bounty" | "grant" | "hackathon" | "job";
  title: string;
  url: string;
  description?: string | null;
  reward_usd?: number | null;
  deadline?: string | null;
  difficulty?: string | null;
  raw: unknown;
}

const UA = "APEX-OS/1.0 (opportunity-hunter)";

/** Superteam Earn public listings — bounties, grants, projects. */
export async function fetchSuperteamEarn(): Promise<OppDraft[]> {
  try {
    const res = await fetch(
      "https://earn.superteam.fun/api/listings?take=40&order=desc",
      { headers: { "User-Agent": UA, Accept: "application/json" } },
    );
    if (!res.ok) return [];
    const data = (await res.json()) as unknown;
    const list = Array.isArray(data) ? data : (data as { listings?: unknown[] }).listings ?? [];
    return (list as Array<Record<string, unknown>>).slice(0, 40).map((l) => {
      const slug = String(l.slug ?? l.id ?? Math.random());
      const reward = Number(
        (l.usdValue as number | undefined) ??
          (l.rewardAmount as number | undefined) ??
          0,
      );
      const typeRaw = String(l.type ?? "bounty").toLowerCase();
      const kind: OppDraft["kind"] =
        typeRaw.includes("grant") ? "grant" :
        typeRaw.includes("hack") ? "hackathon" :
        typeRaw.includes("job") ? "job" : "bounty";
      return {
        source: "superteam_earn",
        external_id: slug,
        kind,
        title: String(l.title ?? "Untitled"),
        url: `https://earn.superteam.fun/listings/${typeRaw}/${slug}`,
        description: (l.description as string | undefined)?.slice(0, 2000) ?? null,
        reward_usd: Number.isFinite(reward) && reward > 0 ? reward : null,
        deadline: (l.deadline as string | undefined) ?? null,
        difficulty: null,
        raw: l,
      };
    });
  } catch {
    return [];
  }
}

/** Devpost hackathons (public open hackathons feed). */
export async function fetchDevpostHackathons(): Promise<OppDraft[]> {
  try {
    const res = await fetch(
      "https://devpost.com/api/hackathons?status[]=open&per_page=20",
      { headers: { "User-Agent": UA, Accept: "application/json" } },
    );
    if (!res.ok) return [];
    const data = (await res.json()) as { hackathons?: Array<Record<string, unknown>> };
    return (data.hackathons ?? []).slice(0, 30).map((h) => {
      const prize = String((h.prize_amount as string | undefined) ?? "")
        .replace(/[^\d.]/g, "");
      return {
        source: "devpost",
        external_id: String(h.id ?? h.url),
        kind: "hackathon" as const,
        title: String(h.title ?? "Hackathon"),
        url: String(h.url ?? ""),
        description:
          ((h.organization_name as string | undefined) ?? "") +
          " · " +
          ((h.themes as Array<{ name?: string }> | undefined)
            ?.map((t) => t.name)
            .filter(Boolean)
            .join(", ") ?? ""),
        reward_usd: prize ? Number(prize) : null,
        deadline: (h.submission_period_dates as string | undefined) ?? null,
        difficulty: null,
        raw: h,
      };
    });
  } catch {
    return [];
  }
}

export async function fetchAllOpportunities(): Promise<OppDraft[]> {
  const [a, b] = await Promise.all([fetchSuperteamEarn(), fetchDevpostHackathons()]);
  return [...a, ...b];
}
