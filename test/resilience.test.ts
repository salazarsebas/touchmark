import { describe, expect, test } from "bun:test";
import { parseConfig } from "../src/config/load";
import { GitHub } from "../src/data/github";
import { collectSnapshot } from "../src/data/snapshot";
import { fetchStack } from "../src/data/stack";
import { fakeFetch, gql, json } from "./helpers/fake-fetch";

const noSleep = async () => {};
const owned = gql("repositories(", { user: { id: "U1", repositories: { pageInfo: { hasNextPage: false, endCursor: null }, nodes: [{ nameWithOwner: "me/a" }] } } });
const repoA = { nameWithOwner: "me/a", languages: { edges: [{ size: 1000, node: { name: "Rust", color: "#dea584" } }] }, defaultBranchRef: { target: { all: { totalCount: 1 }, mine: { totalCount: 1 } } } };

describe("stack resilience", () => {
  test("one missing repository does not drop the rest of its batch", async () => {
    const f = fakeFetch([owned, { match: (u, b) => u.endsWith("/graphql") && b.includes("r0: repository"), respond: () => json({ data: { r0: repoA, r1: null }, errors: [{ type: "NOT_FOUND", path: ["r1"], message: "Could not resolve" }] }) }]);
    const gh = new GitHub("t", { fetch: f.impl, sleep: noSleep });
    const s = await fetchStack(gh, "me", { include: [], exclude: [], limit: 8, extraRepos: ["gone/repo"] });
    expect(s.map((l) => l.name)).toEqual(["Rust"]);
  });

  test("a failed batch is reported", async () => {
    const f = fakeFetch([owned, { match: (u, b) => u.endsWith("/graphql") && b.includes("r0: repository"), respond: () => new Response("down", { status: 502 }) }]);
    const gh = new GitHub("t", { fetch: f.impl, sleep: noSleep });
    const warnings: string[] = [];
    await fetchStack(gh, "me", { include: [], exclude: [], limit: 8, extraRepos: [], onWarning: (w) => warnings.push(w) });
    expect(warnings.length).toBe(1);
  });
});

describe("graphql rate limits", () => {
  test("RATE_LIMITED errors returned with HTTP 200 are retried", async () => {
    let n = 0;
    const f = fakeFetch([{ match: (u) => u.endsWith("/graphql"), respond: () => (n++ === 0 ? json({ errors: [{ type: "RATE_LIMITED", message: "API rate limit exceeded" }] }) : json({ data: { ok: 1 } })) }]);
    const gh = new GitHub("t", { fetch: f.impl, sleep: noSleep });
    expect(await gh.graphql<{ ok: number }>("{ ok }")).toEqual({ ok: 1 });
  });
});

describe("user fallback", () => {
  const cfg = parseConfig("profile: { name: A, role: B, thesis: C }\n");
  const failing = () =>
    fakeFetch([
      { match: (u, b) => u.endsWith("/graphql") && b.includes("createdAt"), respond: () => new Response("boom", { status: 502 }) },
      { match: (u, b) => u.endsWith("/graphql") && b.includes("search("), respond: () => json({ data: { search: { issueCount: 0, pageInfo: { hasNextPage: false, endCursor: null }, nodes: [] } } }) },
      gql("repositories(", { user: { id: "U", repositories: { pageInfo: { hasNextPage: false, endCursor: null }, nodes: [] } } }),
    ]);

  test("falls back to the previous user stats with a warning", async () => {
    const f = failing();
    const gh = new GitHub("t", { fetch: f.impl, sleep: noSleep });
    const user = { login: "me", name: "Me", createdAt: "2026-01-01T00:00:00Z", mergedPrs: 9, reviewsLifetime: 4, reviewsLastYear: 4 };
    const { snapshot, warnings } = await collectSnapshot(cfg, gh, "me", { previous: { user }, fetch: f.impl, now: new Date("2026-12-01T00:00:00Z") });
    expect(snapshot.user.mergedPrs).toBe(9);
    expect(warnings.some((w) => w.includes("profile"))).toBe(true);
  });

  test("fails clearly when there is no previous snapshot", async () => {
    const f = failing();
    const gh = new GitHub("t", { fetch: f.impl, sleep: noSleep });
    await expect(collectSnapshot(cfg, gh, "me", { fetch: f.impl, now: new Date("2026-12-01T00:00:00Z") })).rejects.toThrow();
  });
});
