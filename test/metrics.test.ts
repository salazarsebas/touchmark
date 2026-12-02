import { describe, expect, test } from "bun:test";
import { GitHub, NotFoundError } from "../src/data/github";
import { distinctContributors, fetchRepo, fetchUser } from "../src/data/metrics";
import { fakeFetch, gql, json, rest } from "./helpers/fake-fetch";

const noSleep = async () => {};

const repoData = {
  repository: { nameWithOwner: "salazarsebas/cougr", url: "https://github.com/salazarsebas/cougr", description: "ECS for on-chain games", stargazerCount: 54, forkCount: 157, releases: { totalCount: 9 } },
  merged: { issueCount: 420 },
  thirdParty: { issueCount: 301 },
};

const contributors = [
  { login: "salazarsebas", type: "User", contributions: 300 },
  { login: "alice", type: "User", contributions: 40 },
  { login: "dependabot[bot]", type: "Bot", contributions: 12 },
  { login: "renovate-helper", type: "Bot", contributions: 3 },
  { login: "bob", type: "User", contributions: 9 },
];

describe("fetchRepo", () => {
  test("excludes bots and the user from contributors", async () => {
    const f = fakeFetch([gql("repository(", repoData), gql("merged: search", repoData), rest("/repos/salazarsebas/cougr/contributors", contributors)]);
    const gh = new GitHub("t", { fetch: f.impl, sleep: noSleep });
    const r = await fetchRepo(gh, "salazarsebas/cougr", "salazarsebas");
    expect(r.contributors).toEqual(["alice", "bob"]);
    expect(r).toMatchObject({ fullName: "salazarsebas/cougr", stars: 54, forks: 157, releases: 9, mergedPrs: 420, thirdPartyMergedPrs: 301 });
  });

  test("renamed repos are searched under their canonical name", async () => {
    const f = fakeFetch([
      gql("repository(", { repository: { ...repoData.repository, nameWithOwner: "mislav/hub", url: "https://github.com/mislav/hub" } }),
      { match: (u, b) => u.endsWith("/graphql") && b.includes("search(") && b.includes("repo:mislav/hub"), respond: () => json({ data: { merged: { issueCount: 402 }, thirdParty: { issueCount: 300 } } }) },
      { match: (u, b) => u.endsWith("/graphql") && b.includes("repo:github/hub"), respond: () => json({ data: { merged: { issueCount: 0 }, thirdParty: { issueCount: 0 } } }) },
      rest("/repos/mislav/hub/contributors", contributors),
    ]);
    const gh = new GitHub("t", { fetch: f.impl, sleep: noSleep });
    const r = await fetchRepo(gh, "github/hub", "salazarsebas");
    expect(r.fullName).toBe("mislav/hub");
    expect(r.mergedPrs).toBe(402);
    expect(r.thirdPartyMergedPrs).toBe(300);
  });

  test("follows pagination of contributors", async () => {
    const f = fakeFetch([
      gql("repository(", repoData), gql("merged: search", repoData),
      { match: (u) => u.includes("contributors") && u.includes("page=2"), respond: () => json([{ login: "carol", type: "User" }]) },
      rest("/repos/salazarsebas/cougr/contributors", contributors, { link: '<https://api.github.com/repos/salazarsebas/cougr/contributors?per_page=100&anon=false&page=2>; rel="next"' }),
    ]);
    const gh = new GitHub("t", { fetch: f.impl, sleep: noSleep });
    const r = await fetchRepo(gh, "salazarsebas/cougr", "salazarsebas");
    expect(r.contributors).toEqual(["alice", "bob", "carol"]);
  });

  test("missing repository throws NotFoundError", async () => {
    const f = fakeFetch([{ match: (u) => u.endsWith("/graphql"), respond: () => json({ data: { repository: null }, errors: [{ type: "NOT_FOUND", message: "Could not resolve" }] }) }]);
    const gh = new GitHub("t", { fetch: f.impl, sleep: noSleep });
    await expect(fetchRepo(gh, "nobody/nothing", "x")).rejects.toBeInstanceOf(NotFoundError);
  });

  test("retries a 502 and then succeeds", async () => {
    let n = 0;
    const f = fakeFetch([
      { match: (u) => u.endsWith("/graphql") && n++ === 0, respond: () => new Response("bad gateway", { status: 502 }) },
      gql("repository(", repoData), gql("merged: search", repoData),
      rest("/repos/salazarsebas/cougr/contributors", contributors),
    ]);
    const gh = new GitHub("t", { fetch: f.impl, sleep: noSleep });
    const r = await fetchRepo(gh, "salazarsebas/cougr", "salazarsebas");
    expect(r.stars).toBe(54);
  });

  test("gives up after 3 attempts", async () => {
    const f = fakeFetch([{ match: () => true, respond: () => new Response("down", { status: 503 }) }]);
    const gh = new GitHub("t", { fetch: f.impl, sleep: noSleep });
    await expect(gh.rest("/rate_limit")).rejects.toThrow("503");
    expect(f.calls.length).toBe(3);
  });
});

describe("fetchUser", () => {
  test("sums review contributions across yearly windows", async () => {
    const f = fakeFetch([
      gql("createdAt", { user: { login: "salazarsebas", name: "Sebastián Salazar", createdAt: "2024-03-01T00:00:00Z", pullRequests: { totalCount: 1104 } }, publicMerged: { issueCount: 976 } }),
      gql("contributionsCollection", {
        user: {
          y0: { totalPullRequestReviewContributions: 10 },
          y1: { totalPullRequestReviewContributions: 200 },
          y2: { totalPullRequestReviewContributions: 321 },
          last: { totalPullRequestReviewContributions: 521 },
        },
      }),
    ]);
    const gh = new GitHub("t", { fetch: f.impl, sleep: noSleep });
    const u = await fetchUser(gh, "salazarsebas", new Date("2026-12-01T00:00:00Z"));
    expect(u).toEqual({ login: "salazarsebas", name: "Sebastián Salazar", createdAt: "2024-03-01T00:00:00Z", mergedPrs: 976, reviewsLifetime: 531, reviewsLastYear: 521 });
    expect(f.calls[0]!.body).toContain("is:public");
    const windows = f.calls[1]!.body.match(/y\d+: contributionsCollection/g);
    expect(windows?.length).toBe(3);
  });
});

describe("distinctContributors", () => {
  test("unions logins across repos", () => {
    const base = { fullName: "", url: "", description: "", stars: 0, forks: 0, releases: 0, mergedPrs: 0, thirdPartyMergedPrs: 0 };
    expect(distinctContributors([{ ...base, contributors: ["a", "b"] }, { ...base, contributors: ["b", "c"] }])).toEqual(["a", "b", "c"]);
  });
});
