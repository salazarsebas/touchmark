import type { GitHub } from "./github";

export interface LangShare {
  name: string;
  color: string;
  share: number;
}

interface RepoLangs {
  nameWithOwner: string;
  languages: { edges: { size: number; node: { name: string; color: string | null } }[] };
  defaultBranchRef: { target: { all?: { totalCount: number }; mine?: { totalCount: number } } } | null;
}

const BATCH = 20;

/** Languages that measure generated output, notebooks or markup rather than code someone wrote. */
const NOT_CODE = new Set(["Jupyter Notebook", "HTML", "CSS", "SCSS", "Less", "Makefile", "Dockerfile", "Procfile", "Batchfile", "PowerShell", "Roff", "TeX"]);

async function ownedRepos(gh: GitHub, login: string): Promise<{ id: string; names: string[] }> {
  const names: string[] = [];
  let after: string | null = null;
  let id = "";
  for (;;) {
    const data: { user: { id: string; repositories: { pageInfo: { hasNextPage: boolean; endCursor: string | null }; nodes: { nameWithOwner: string }[] } } } = await gh.graphql(
      `query($login: String!, $after: String) { user(login: $login) { id repositories(first: 100, after: $after, ownerAffiliations: OWNER, isFork: false, privacy: PUBLIC) { pageInfo { hasNextPage endCursor } nodes { nameWithOwner } } } }`,
      { login, after },
    );
    id = data.user.id;
    names.push(...data.user.repositories.nodes.map((n) => n.nameWithOwner));
    if (!data.user.repositories.pageInfo.hasNextPage) break;
    after = data.user.repositories.pageInfo.endCursor;
  }
  return { id, names };
}

export async function fetchStack(
  gh: GitHub,
  login: string,
  opts: { include: string[]; exclude: string[]; limit: number; extraRepos: string[]; onWarning?: (message: string) => void },
): Promise<LangShare[]> {
  const { id, names } = await ownedRepos(gh, login);
  const excluded = new Set(opts.exclude.map((r) => r.toLowerCase()));
  const repos = [...new Map([...names, ...opts.extraRepos, ...opts.include].map((r) => [r.toLowerCase(), r])).values()].filter((r) => !excluded.has(r.toLowerCase()));

  const weights = new Map<string, { color: string; weight: number }>();
  for (let i = 0; i < repos.length; i += BATCH) {
    const batch = repos.slice(i, i + BATCH);
    const fields = batch
      .map((full, j) => {
        const [owner, name] = full.split("/");
        return `r${j}: repository(owner: ${JSON.stringify(owner)}, name: ${JSON.stringify(name)}) { nameWithOwner languages(first: 10, orderBy: { field: SIZE, direction: DESC }) { edges { size node { name color } } } defaultBranchRef { target { ... on Commit { all: history { totalCount } mine: history(author: { id: $id }) { totalCount } } } } }`;
      })
      .join("\n");
    let data: Record<string, RepoLangs | null>;
    try {
      data = await gh.graphqlPartial<Record<string, RepoLangs | null>>(`query($id: ID!) { ${fields} }`, { id });
    } catch (e) {
      opts.onWarning?.(`Language stats for ${batch.length} repositories could not be read (${(e as Error).message}); the stack card may be incomplete.`);
      continue;
    }
    for (const repo of Object.values(data)) {
      const all = repo?.defaultBranchRef?.target.all?.totalCount ?? 0;
      const mine = repo?.defaultBranchRef?.target.mine?.totalCount ?? 0;
      if (!repo || all === 0 || mine === 0) continue;
      const ratio = mine / all;
      for (const e of repo.languages.edges) {
        if (NOT_CODE.has(e.node.name)) continue;
        const cur = weights.get(e.node.name) ?? { color: e.node.color ?? "#8b949e", weight: 0 };
        cur.weight += e.size * ratio;
        weights.set(e.node.name, cur);
      }
    }
  }

  const top = [...weights.entries()].sort((a, b) => b[1].weight - a[1].weight).slice(0, opts.limit);
  const total = top.reduce((s, [, v]) => s + v.weight, 0);
  return total === 0 ? [] : top.map(([name, v]) => ({ name, color: v.color, share: v.weight / total }));
}
