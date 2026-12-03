import type { GitHub } from "./github";

export interface FootprintEntry {
  fullName: string;
  url: string;
  stars: number;
  mergedPrs: number;
  /** Owner avatar as a data: URI, so it renders inside an SVG served through GitHub's image proxy. */
  ownerAvatar: string;
}

export interface Footprint {
  top: FootprintEntry[];
  totalRepos: number;
}

interface SearchPage {
  search: {
    issueCount: number;
    pageInfo: { hasNextPage: boolean; endCursor: string | null };
    nodes: { repository?: { nameWithOwner: string; url: string; stargazerCount: number; pushedAt: string | null; isArchived: boolean; owner: { login: string; avatarUrl: string } } }[];
  };
}

const QUERY = `query($q: String!, $after: String) {
  search(type: ISSUE, query: $q, first: 100, after: $after) {
    issueCount
    pageInfo { hasNextPage endCursor }
    nodes { ... on PullRequest { repository { nameWithOwner url stargazerCount pushedAt isArchived owner { login avatarUrl } } } }
  }
}`;

const SEARCH_CAP = 1000;
const DAY = 86_400_000;
/** Repositories with no push in this many days are not featured. */
const STALE_DAYS = 365;
const iso = (t: number) => new Date(t).toISOString().slice(0, 10);

type Node = NonNullable<SearchPage["search"]["nodes"][number]["repository"]>;

async function searchRange(gh: GitHub, base: string, from: number, to: number, out: Node[]): Promise<void> {
  const q = `${base} created:${iso(from)}..${iso(to)}`;
  let page = await gh.graphql<SearchPage>(QUERY, { q, after: null });
  if (page.search.issueCount > SEARCH_CAP && to - from >= DAY) {
    // GitHub search returns at most 1,000 results, so split the date range until each half fits.
    const mid = from + Math.floor((to - from) / DAY / 2) * DAY;
    await searchRange(gh, base, from, mid, out);
    await searchRange(gh, base, mid + DAY, to, out);
    return;
  }
  for (;;) {
    for (const n of page.search.nodes) if (n.repository) out.push(n.repository);
    if (!page.search.pageInfo.hasNextPage) break;
    page = await gh.graphql<SearchPage>(QUERY, { q, after: page.search.pageInfo.endCursor });
  }
}

async function toDataUri(url: string, fetchImpl: typeof fetch): Promise<string> {
  try {
    const res = await fetchImpl(`${url}${url.includes("?") ? "&" : "?"}s=80`, { signal: AbortSignal.timeout(10_000) });
    if (!res.ok) return "";
    const type = res.headers.get("content-type")?.split(";")[0] ?? "image/png";
    return `data:${type};base64,${Buffer.from(await res.arrayBuffer()).toString("base64")}`;
  } catch {
    return "";
  }
}

export async function fetchFootprint(
  gh: GitHub,
  login: string,
  exclude: { owners: string[]; repos: string[]; since: string; until: string; hide?: string[]; now?: number },
  pin: string[],
  limit: number,
  fetchImpl: typeof fetch = fetch,
): Promise<Footprint> {
  const nodes: Node[] = [];
  await searchRange(gh, `is:pr is:merged author:${login} -user:${login}`, Date.parse(exclude.since), Date.parse(exclude.until), nodes);

  const owners = new Set([login, ...exclude.owners].map((o) => o.toLowerCase()));
  const repos = new Set(exclude.repos.map((r) => r.toLowerCase()));
  const byRepo = new Map<string, { node: Node; count: number }>();
  for (const node of nodes) {
    const key = node.nameWithOwner.toLowerCase();
    if (owners.has(node.owner.login.toLowerCase()) || repos.has(key)) continue;
    const entry = byRepo.get(key) ?? { node, count: 0 };
    entry.count++;
    byRepo.set(key, entry);
  }

  const pinIndex = new Map(pin.map((p, i) => [p.toLowerCase(), i]));
  const hidden = new Set((exclude.hide ?? []).map((r) => r.toLowerCase()));
  const stale = (exclude.now ?? Date.now()) - STALE_DAYS * DAY;
  // Pins first, in order. Then depth of work (merged PRs), then stars. Archived or long-idle projects
  // still count toward the total but aren't featured, so the card shows where the work is alive.
  const ranked = [...byRepo.entries()]
    .filter(([k, { node }]) => !hidden.has(k) && (pinIndex.has(k) || (!node.isArchived && (!node.pushedAt || Date.parse(node.pushedAt) >= stale))))
    .sort(([ka, a], [kb, b]) => {
      const pa = pinIndex.get(ka) ?? Infinity;
      const pb = pinIndex.get(kb) ?? Infinity;
      if (pa !== pb) return pa - pb;
      return b.count - a.count || b.node.stargazerCount - a.node.stargazerCount;
    });

  const top = await Promise.all(
    ranked.slice(0, limit).map(async ([, { node, count }]) => ({
      fullName: node.nameWithOwner,
      url: node.url,
      stars: node.stargazerCount,
      mergedPrs: count,
      ownerAvatar: await toDataUri(node.owner.avatarUrl, fetchImpl),
    })),
  );
  return { top, totalRepos: byRepo.size };
}
