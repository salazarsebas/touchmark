import type { GitHub } from "./github";

/** Where the profile owner's public work went over a recent window. */
export interface Focus {
  days: number;
  total: number;
  repos: { fullName: string; url: string; count: number }[];
}

type ByRepo = { repository: { nameWithOwner: string; url: string; isPrivate: boolean }; contributions: { totalCount: number } }[];

interface Query {
  user: {
    contributionsCollection: {
      commitContributionsByRepository: ByRepo;
      pullRequestContributionsByRepository: ByRepo;
      pullRequestReviewContributionsByRepository: ByRepo;
      issueContributionsByRepository: ByRepo;
    };
  };
}

const KINDS = ["commitContributionsByRepository", "pullRequestContributionsByRepository", "pullRequestReviewContributionsByRepository", "issueContributionsByRepository"] as const;

/** Commits, pull requests, reviews and issues per public repository over the last `days` days. */
export async function fetchFocus(gh: GitHub, login: string, now: Date, days = 90): Promise<Focus> {
  const from = new Date(now.getTime() - days * 86_400_000).toISOString();
  const fields = KINDS.map((k) => `${k}(maxRepositories: 25) { repository { nameWithOwner url isPrivate } contributions { totalCount } }`).join("\n");
  const data = await gh.graphql<Query>(`query($login: String!, $from: DateTime!, $to: DateTime!) { user(login: $login) { contributionsCollection(from: $from, to: $to) { ${fields} } } }`, {
    login,
    from,
    to: now.toISOString(),
  });
  const byRepo = new Map<string, { fullName: string; url: string; count: number }>();
  for (const kind of KINDS)
    for (const r of data.user.contributionsCollection[kind]) {
      if (r.repository.isPrivate) continue;
      const key = r.repository.nameWithOwner.toLowerCase();
      const entry = byRepo.get(key) ?? { fullName: r.repository.nameWithOwner, url: r.repository.url, count: 0 };
      entry.count += r.contributions.totalCount;
      byRepo.set(key, entry);
    }
  const repos = [...byRepo.values()].filter((r) => r.count > 0).sort((a, b) => b.count - a.count);
  return { days, total: repos.reduce((a, r) => a + r.count, 0), repos };
}
