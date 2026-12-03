import type { GitHub } from "./github";

/** A pull request the profile owner chose to highlight, as GitHub reports it. */
export interface NotablePr {
  ref: string;
  title: string;
  url: string;
  repo: string;
  state: "MERGED" | "OPEN" | "CLOSED";
  mergedAt: string | null;
  additions: number;
  deletions: number;
  author: string;
}

interface Query {
  repository: {
    pullRequest: { title: string; url: string; state: NotablePr["state"]; mergedAt: string | null; additions: number; deletions: number; author: { login: string } | null } | null;
  } | null;
}

export async function fetchNotable(gh: GitHub, ref: string): Promise<NotablePr | null> {
  const m = ref.match(/^([\w.-]+)\/([\w.-]+)#(\d+)$/);
  if (!m) return null;
  const [, owner, name, num] = m as unknown as [string, string, string, string];
  const data = await gh.graphqlPartial<Query>(
    `query($owner: String!, $name: String!, $number: Int!) { repository(owner: $owner, name: $name) { pullRequest(number: $number) { title url state mergedAt additions deletions author { login } } } }`,
    { owner, name, number: Number(num) },
  );
  const pr = data?.repository?.pullRequest;
  if (!pr) return null;
  return { ref, title: pr.title, url: pr.url, repo: `${owner}/${name}`, state: pr.state, mergedAt: pr.mergedAt, additions: pr.additions, deletions: pr.deletions, author: pr.author?.login ?? "" };
}
