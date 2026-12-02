import type { GitHub } from "./github";
import type { RepoStats, UserStats } from "./types";

const BOT_AUTHORS = ["app/dependabot", "app/renovate", "app/github-actions"];

export function isBot(login: string, type?: string): boolean {
  return type === "Bot" || login.endsWith("[bot]");
}

interface RepoQuery {
  repository: { nameWithOwner: string; url: string; description: string | null; stargazerCount: number; forkCount: number; releases: { totalCount: number } };
}

interface CountQuery {
  merged: { issueCount: number };
  thirdParty: { issueCount: number };
}

export async function fetchRepo(gh: GitHub, fullName: string, login: string): Promise<RepoStats> {
  const [owner, name] = fullName.split("/") as [string, string];
  const data = await gh.graphql<RepoQuery>(
    `query($owner: String!, $name: String!) { repository(owner: $owner, name: $name) { nameWithOwner url description stargazerCount forkCount releases { totalCount } } }`,
    { owner, name },
  );
  // Search does not follow renames or transfers, so count PRs under the canonical name GitHub resolved.
  const canonical = data.repository.nameWithOwner;
  const notBots = BOT_AUTHORS.map((b) => `-author:${b}`).join(" ");
  const counts = await gh.graphql<CountQuery>(
    `query($merged: String!, $thirdParty: String!) {
      merged: search(type: ISSUE, query: $merged, first: 0) { issueCount }
      thirdParty: search(type: ISSUE, query: $thirdParty, first: 0) { issueCount }
    }`,
    { merged: `repo:${canonical} is:pr is:merged`, thirdParty: `repo:${canonical} is:pr is:merged -author:${login} ${notBots}` },
  );
  const people = await gh.restPaged<{ login: string; type?: string }>(`/repos/${canonical}/contributors?per_page=100&anon=false`);
  const self = login.toLowerCase();
  return {
    fullName: canonical,
    url: data.repository.url,
    description: data.repository.description ?? "",
    stars: data.repository.stargazerCount,
    forks: data.repository.forkCount,
    releases: data.repository.releases.totalCount,
    contributors: people.filter((p) => p.login && !isBot(p.login, p.type) && p.login.toLowerCase() !== self).map((p) => p.login),
    mergedPrs: counts.merged.issueCount,
    thirdPartyMergedPrs: counts.thirdParty.issueCount,
  };
}

export function distinctContributors(repos: RepoStats[]): string[] {
  const seen = new Map<string, string>();
  for (const r of repos) for (const c of r.contributors) if (!seen.has(c.toLowerCase())) seen.set(c.toLowerCase(), c);
  return [...seen.values()];
}

/** Year-long windows from account creation to `now` (GitHub caps contributionsCollection at one year). */
export function yearWindows(createdAt: string, now: Date): { from: string; to: string }[] {
  const out: { from: string; to: string }[] = [];
  let from = new Date(createdAt);
  while (from < now) {
    const to = new Date(from);
    to.setUTCFullYear(to.getUTCFullYear() + 1);
    const end = to < now ? to : now;
    out.push({ from: from.toISOString(), to: end.toISOString() });
    from = end;
  }
  return out;
}

export async function fetchUser(gh: GitHub, login: string, now = new Date()): Promise<UserStats> {
  // Merged PRs come from search restricted to public repositories, so a broad personal token never adds private work.
  const base = await gh.graphql<{ user: { login: string; name: string | null; createdAt: string }; publicMerged: { issueCount: number } }>(
    `query($login: String!, $merged: String!) {
      user(login: $login) { login name createdAt }
      publicMerged: search(type: ISSUE, query: $merged, first: 0) { issueCount }
    }`,
    { login, merged: `is:pr is:merged is:public author:${login}` },
  );
  const windows = yearWindows(base.user.createdAt, now);
  const aliases = windows.map((w, i) => `y${i}: contributionsCollection(from: "${w.from}", to: "${w.to}") { totalPullRequestReviewContributions }`).join("\n");
  const reviews = await gh.graphql<{ user: Record<string, { totalPullRequestReviewContributions: number }> }>(
    `query($login: String!) { user(login: $login) { ${aliases}\n last: contributionsCollection { totalPullRequestReviewContributions } } }`,
    { login },
  );
  const lifetime = windows.reduce((sum, _, i) => sum + (reviews.user[`y${i}`]?.totalPullRequestReviewContributions ?? 0), 0);
  return {
    login: base.user.login,
    name: base.user.name ?? base.user.login,
    createdAt: base.user.createdAt,
    mergedPrs: base.publicMerged.issueCount,
    reviewsLifetime: lifetime,
    reviewsLastYear: reviews.user.last?.totalPullRequestReviewContributions ?? 0,
  };
}
