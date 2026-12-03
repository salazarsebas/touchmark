import { describe, expect, test } from "bun:test";
import { parseConfig } from "../src/config/load";
import { fetchFootprint } from "../src/data/footprint";
import { GitHub } from "../src/data/github";
import { fetchPackage } from "../src/data/registries";
import { collectSnapshot } from "../src/data/snapshot";
import { fetchStack } from "../src/data/stack";
import { checkUrl } from "../src/data/urls";
import { fakeFetch, gql, json, rest, type Route } from "./helpers/fake-fetch";

const noSleep = async () => {};
const PNG = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);

describe("registries", () => {
  test("crates.io totals and 90 day window", async () => {
    const f = fakeFetch([{ match: (u) => u === "https://crates.io/api/v1/crates/cougr-core", respond: () => json({ crate: { downloads: 2165, recent_downloads: 1580 } }) }]);
    const p = await fetchPackage({ registry: "crates", name: "cougr-core" }, f.impl);
    expect(p).toEqual({ registry: "crates", name: "cougr-core", url: "https://crates.io/crates/cougr-core", downloads: 2165, recent: 1580, recentWindow: "90d" });
  });

  test("npm sums 18 month chunks and reads last month", async () => {
    const f = fakeFetch([
      { match: (u) => u.includes("/point/last-month/"), respond: () => json({ downloads: 50 }) },
      { match: (u) => u.includes("/range/") || u.includes("/point/"), respond: () => json({ downloads: 100 }) },
    ]);
    const p = await fetchPackage({ registry: "npm", name: "left-pad" }, f.impl, new Date("2016-09-01T00:00:00Z"));
    expect(p.recent).toBe(50);
    expect(p.recentWindow).toBe("30d");
    expect(p.downloads).toBe(200); // 2015-01-10..2016-09-01 spans two 18-month chunks
  });
});

function prNode(repo: string, stars: number) {
  const [owner] = repo.split("/");
  return { repository: { nameWithOwner: repo, url: `https://github.com/${repo}`, stargazerCount: stars, owner: { login: owner, avatarUrl: `https://avatars.example/${owner}?v=4` } } };
}

describe("footprint", () => {
  const avatar: Route = { match: (u) => u.startsWith("https://avatars.example/"), respond: () => new Response(PNG, { headers: { "content-type": "image/png" } }) };

  test("partitions large searches and excludes owned and maintained repos", async () => {
    const queries: string[] = [];
    const search: Route = {
      match: (u, b) => u.endsWith("/graphql") && b.includes("search("),
      respond: (_u, b) => {
        const q = JSON.parse(b).variables.q as string;
        queries.push(q);
        if (q.includes("2023-01-01..2026-12-01")) return json({ data: { search: { issueCount: 1104, pageInfo: { hasNextPage: false, endCursor: null }, nodes: [] } } });
        const nodes = q.includes("created:2023") ? [prNode("stellar/freighter", 123), prNode("akkuea/akkuea", 145)] : [prNode("electric-capital/open-dev-data", 1972), prNode("stellar/freighter", 123), prNode("salazarsebas/x", 2), prNode("stellar-zk/stellar-zk", 5)];
        return json({ data: { search: { issueCount: nodes.length, pageInfo: { hasNextPage: false, endCursor: null }, nodes } } });
      },
    };
    const f = fakeFetch([search, avatar]);
    const gh = new GitHub("t", { fetch: f.impl, sleep: noSleep });
    const fp = await fetchFootprint(gh, "salazarsebas", { owners: ["akkuea"], repos: ["stellar-zk/stellar-zk"], since: "2023-01-01", until: "2026-12-01" }, [], 6, f.impl);
    expect(queries.length).toBeGreaterThanOrEqual(3);
    // Ranked by depth of work first, so two merged PRs outrank a single PR in a bigger repository.
    expect(fp.top.map((e) => e.fullName)).toEqual(["stellar/freighter", "electric-capital/open-dev-data"]);
    expect(fp.top[0]!.mergedPrs).toBe(2);
    expect(fp.top[1]!.ownerAvatar.startsWith("data:image/png;base64,")).toBe(true);
    expect(fp.totalRepos).toBe(2);
  });

  test("pins come first in the given order", async () => {
    const search: Route = {
      match: (u, b) => u.endsWith("/graphql") && b.includes("search("),
      respond: () => json({ data: { search: { issueCount: 3, pageInfo: { hasNextPage: false, endCursor: null }, nodes: [prNode("big/one", 9000), prNode("stellar/freighter", 123), prNode("mid/two", 500)] } } }),
    };
    const f = fakeFetch([search, avatar]);
    const gh = new GitHub("t", { fetch: f.impl, sleep: noSleep });
    const fp = await fetchFootprint(gh, "me", { owners: [], repos: [], since: "2026-01-01", until: "2026-12-01" }, ["stellar/freighter"], 2, f.impl);
    expect(fp.top.map((e) => e.fullName)).toEqual(["stellar/freighter", "big/one"]);
    expect(fp.totalRepos).toBe(3);
  });
});

describe("stack", () => {
  test("weights language bytes by the user's commit share and respects limit", async () => {
    const f = fakeFetch([
      gql("repositories(", { user: { id: "U1", repositories: { pageInfo: { hasNextPage: false, endCursor: null }, nodes: [{ nameWithOwner: "me/a" }, { nameWithOwner: "me/b" }] } } }),
      gql("r0: repository", {
        r0: { nameWithOwner: "me/a", languages: { edges: [{ size: 1000, node: { name: "Rust", color: "#dea584" } }, { size: 1000, node: { name: "TypeScript", color: "#3178c6" } }] }, defaultBranchRef: { target: { all: { totalCount: 10 }, mine: { totalCount: 10 } } } },
        r1: { nameWithOwner: "me/b", languages: { edges: [{ size: 4000, node: { name: "Cairo", color: "#ff4a48" } }, { size: 10, node: { name: "Shell", color: "#89e051" } }] }, defaultBranchRef: { target: { all: { totalCount: 10 }, mine: { totalCount: 5 } } } },
      }),
    ]);
    const gh = new GitHub("t", { fetch: f.impl, sleep: noSleep });
    const s = await fetchStack(gh, "me", { include: [], exclude: [], limit: 3, extraRepos: [] });
    expect(s.map((l) => l.name)).toEqual(["Cairo", "Rust", "TypeScript"]);
    expect(s.reduce((a, l) => a + l.share, 0)).toBeCloseTo(1, 9);
  });
});

test("stack ignores notebooks and markup", async () => {
  const f = fakeFetch([
    gql("repositories(", { user: { id: "U1", repositories: { pageInfo: { hasNextPage: false, endCursor: null }, nodes: [{ nameWithOwner: "me/a" }] } } }),
    gql("r0: repository", {
      r0: { nameWithOwner: "me/a", languages: { edges: [{ size: 9000, node: { name: "Jupyter Notebook", color: "#DA5B0B" } }, { size: 5000, node: { name: "HTML", color: "#e34c26" } }, { size: 100, node: { name: "Rust", color: "#dea584" } }] }, defaultBranchRef: { target: { all: { totalCount: 1 }, mine: { totalCount: 1 } } } },
    }),
  ]);
  const gh = new GitHub("t", { fetch: f.impl, sleep: noSleep });
  const s = await fetchStack(gh, "me", { include: [], exclude: [], limit: 8, extraRepos: [] });
  expect(s.map((l) => l.name)).toEqual(["Rust"]);
});

describe("checkUrl", () => {
  test("true for 2xx, falls back to GET when HEAD is refused", async () => {
    const f = fakeFetch([
      { match: () => true, respond: () => new Response("", { status: 405 }) },
    ]);
    let calls = 0;
    const impl = (async (u: string, init?: RequestInit) => {
      calls++;
      return init?.method === "HEAD" ? new Response("", { status: 405 }) : new Response("ok", { status: 200 });
    }) as typeof fetch;
    expect(await checkUrl("https://example.org", impl)).toBe(true);
    expect(calls).toBe(2);
    expect(f.calls.length).toBe(0);
  });

  test("bot walls (403, 405, 429) count as reachable, 404 and 5xx do not", async () => {
    const status = (code: number) => (async () => new Response("", { status: code })) as unknown as typeof fetch;
    for (const code of [403, 405, 429]) expect(await checkUrl("https://example.org", status(code))).toBe(true);
    for (const code of [404, 410, 500, 503]) expect(await checkUrl("https://example.org", status(code))).toBe(false);
  });

  test("false on network error", async () => {
    const impl = (async () => {
      throw new Error("timeout");
    }) as unknown as typeof fetch;
    expect(await checkUrl("https://example.org", impl)).toBe(false);
  });
});

describe("collectSnapshot", () => {
  test("falls back to the previous package value when a registry fails", async () => {
    const cfg = parseConfig(`profile: { name: A, role: B, thesis: C }\nprojects: [{ name: Lib, url: "https://lib.dev", evidence: product, packages: [{ registry: crates, name: libx }] }]\n`);
    const f = fakeFetch([
      gql("createdAt", { user: { login: "me", name: "Me", createdAt: "2026-01-01T00:00:00Z", pullRequests: { totalCount: 3 } }, publicMerged: { issueCount: 3 } }),
      gql("contributionsCollection", { user: { y0: { totalPullRequestReviewContributions: 1 }, last: { totalPullRequestReviewContributions: 1 } } }),
      { match: (u) => u.includes("crates.io"), respond: () => new Response("down", { status: 503 }) },
      { match: (u, b) => u.endsWith("/graphql") && b.includes("search("), respond: () => json({ data: { search: { issueCount: 0, pageInfo: { hasNextPage: false, endCursor: null }, nodes: [] } } }) },
      gql("repositories(", { user: { id: "U", repositories: { pageInfo: { hasNextPage: false, endCursor: null }, nodes: [] } } }),
      { match: (u) => u.startsWith("https://lib.dev"), respond: () => new Response("ok") },
    ]);
    const gh = new GitHub("t", { fetch: f.impl, sleep: noSleep });
    const previous = { packages: { "crates:libx": { registry: "crates" as const, name: "libx", url: "https://crates.io/crates/libx", downloads: 77, recent: 7, recentWindow: "90d" as const } } };
    const { snapshot, warnings } = await collectSnapshot(cfg, gh, "me", { previous, fetch: f.impl, now: new Date("2026-12-01T00:00:00Z") });
    expect(snapshot.packages["crates:libx"]!.downloads).toBe(77);
    expect(warnings.some((w) => w.includes("libx"))).toBe(true);
    expect(snapshot.urls["https://lib.dev"]).toBe(true);
  });

  test("warns when a configured repository was renamed and excludes its new name from the footprint", async () => {
    const cfg = parseConfig(`profile: { name: A, role: B, thesis: C }\nmaintained: [old/name]\n`);
    let footprintQuery = "";
    const f = fakeFetch([
      gql("createdAt", { user: { login: "me", name: "Me", createdAt: "2026-01-01T00:00:00Z", pullRequests: { totalCount: 3 } }, publicMerged: { issueCount: 3 } }),
      gql("contributionsCollection", { user: { y0: { totalPullRequestReviewContributions: 1 }, last: { totalPullRequestReviewContributions: 1 } } }),
      gql("repository(owner", { repository: { nameWithOwner: "new/name", url: "https://github.com/new/name", description: "", stargazerCount: 1, forkCount: 1, releases: { totalCount: 0 } } }),
      gql("merged: search", { merged: { issueCount: 1 }, thirdParty: { issueCount: 0 } }),
      rest("/repos/new/name/contributors", []),
      {
        match: (u, b) => u.endsWith("/graphql") && b.includes("search(type: ISSUE, query: $q"),
        respond: (_u, b) => {
          footprintQuery = b;
          return json({ data: { search: { issueCount: 1, pageInfo: { hasNextPage: false, endCursor: null }, nodes: [prNode("new/name", 5)] } } });
        },
      },
      gql("repositories(", { user: { id: "U", repositories: { pageInfo: { hasNextPage: false, endCursor: null }, nodes: [] } } }),
    ]);
    const gh = new GitHub("t", { fetch: f.impl, sleep: noSleep });
    const { snapshot, warnings } = await collectSnapshot(cfg, gh, "me", { fetch: f.impl, now: new Date("2026-12-01T00:00:00Z") });
    expect(warnings.some((w) => w.includes("old/name") && w.includes("new/name"))).toBe(true);
    expect(snapshot.footprint.top.map((e) => e.fullName)).not.toContain("new/name");
    expect(footprintQuery).not.toBe("");
  });

  test("skips a missing repository with a warning", async () => {
    const cfg = parseConfig(`profile: { name: A, role: B, thesis: C }\nprojects: [{ repo: gone/away, evidence: traction }]\n`);
    const f = fakeFetch([
      gql("createdAt", { user: { login: "me", name: "Me", createdAt: "2026-01-01T00:00:00Z", pullRequests: { totalCount: 3 } }, publicMerged: { issueCount: 3 } }),
      gql("contributionsCollection", { user: { y0: { totalPullRequestReviewContributions: 1 }, last: { totalPullRequestReviewContributions: 1 } } }),
      { match: (u, b) => u.endsWith("/graphql") && b.includes("repository(owner"), respond: () => json({ data: { repository: null }, errors: [{ type: "NOT_FOUND", message: "nope" }] }) },
      { match: (u, b) => u.endsWith("/graphql") && b.includes("search("), respond: () => json({ data: { search: { issueCount: 0, pageInfo: { hasNextPage: false, endCursor: null }, nodes: [] } } }) },
      gql("repositories(", { user: { id: "U", repositories: { pageInfo: { hasNextPage: false, endCursor: null }, nodes: [] } } }),
    ]);
    const gh = new GitHub("t", { fetch: f.impl, sleep: noSleep });
    const { snapshot, warnings } = await collectSnapshot(cfg, gh, "me", { fetch: f.impl, now: new Date("2026-12-01T00:00:00Z") });
    expect(snapshot.repos["gone/away"]).toBeUndefined();
    expect(warnings.some((w) => w.includes("gone/away"))).toBe(true);
  });
});
