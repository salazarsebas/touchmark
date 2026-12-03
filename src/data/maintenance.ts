import type { GitHub } from "./github";
import { isBot } from "./metrics";

/** How a maintained repository treats outside contributors, from its merged pull requests. */
export interface Maintenance {
  /** First merged PR per outside author (login to ISO date), bots and the profile owner excluded. */
  firstMerged: Record<string, string>;
  /** Median hours from opening to merge for outside PRs merged in the last 90 days; null with fewer than 3. */
  medianMergeHours: number | null;
  /** True when the repository has more merged PRs than Touchmark reads, so first dates are approximate. */
  capped: boolean;
}

interface Page {
  repository: {
    pullRequests: {
      pageInfo: { hasNextPage: boolean; endCursor: string | null };
      nodes: { createdAt: string; mergedAt: string | null; author: { login: string; __typename: string } | null }[];
    };
  };
}

const QUERY = `query($owner: String!, $name: String!, $after: String) {
  repository(owner: $owner, name: $name) {
    pullRequests(states: MERGED, first: 100, after: $after, orderBy: { field: CREATED_AT, direction: ASC }) {
      pageInfo { hasNextPage endCursor }
      nodes { createdAt mergedAt author { login __typename } }
    }
  }
}`;

const MAX_PAGES = 30;
const DAY = 86_400_000;

export async function fetchMaintenance(gh: GitHub, fullName: string, login: string, now: Date): Promise<Maintenance> {
  const [owner, name] = fullName.split("/") as [string, string];
  const self = login.toLowerCase();
  const firstMerged: Record<string, string> = {};
  const hours: number[] = [];
  const since = now.getTime() - 90 * DAY;
  let after: string | null = null;
  let pages = 0;
  let capped = false;
  for (;;) {
    const page: Page = await gh.graphql<Page>(QUERY, { owner, name, after });
    for (const pr of page.repository.pullRequests.nodes) {
      const a = pr.author;
      if (!a || !pr.mergedAt || isBot(a.login, a.__typename) || a.login.toLowerCase() === self) continue;
      const key = a.login.toLowerCase();
      if (!firstMerged[key] || pr.mergedAt < firstMerged[key]!) firstMerged[key] = pr.mergedAt;
      const merged = Date.parse(pr.mergedAt);
      if (merged >= since) hours.push((merged - Date.parse(pr.createdAt)) / 3_600_000);
    }
    pages++;
    const info = page.repository.pullRequests.pageInfo;
    if (!info.hasNextPage) break;
    if (pages >= MAX_PAGES) {
      capped = true;
      break;
    }
    after = info.endCursor;
  }
  return { firstMerged, medianMergeHours: hours.length >= 3 ? median(hours) : null, capped };
}

export function median(v: number[]): number {
  const s = [...v].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
}

/** Outside contributors whose first merged PR in any of `repos` landed within `days` of `now`. */
export function newContributors(maint: Maintenance[], now: Date, days = 365): number {
  const first = new Map<string, string>();
  for (const m of maint) for (const [k, d] of Object.entries(m.firstMerged)) if (!first.has(k) || d < first.get(k)!) first.set(k, d);
  const since = now.getTime() - days * DAY;
  return [...first.values()].filter((d) => Date.parse(d) >= since).length;
}
