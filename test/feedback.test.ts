import { beforeAll, describe, expect, test } from "bun:test";
import { Resvg } from "@resvg/resvg-js";
import { fetchFocus } from "../src/data/focus";
import { fetchFootprint } from "../src/data/footprint";
import { GitHub } from "../src/data/github";
import { fetchMaintenance, median, newContributors } from "../src/data/maintenance";
import { fetchNotable } from "../src/data/notable";
import { fetchPerson } from "../src/data/people";
import { formatHours, plain } from "../src/model/format";
import { buildModels, type FocusData, type NotableData, type ProjectData } from "../src/model/models";
import { FontBook } from "../src/render/fonts";
import { renderComponent } from "../src/render/render";
import { fakeFetch, json, type Route } from "./helpers/fake-fetch";
import { fixtureConfig, fixtureHistory, fixtureSnapshot } from "./helpers/fixtures";

const noSleep = async () => {};
let book: FontBook;
beforeAll(async () => {
  book = await FontBook.load(new URL("../fonts/", import.meta.url));
});

const render = (m: Parameters<typeof renderComponent>[0], theme: "instrument" | "specsheet" = "instrument", mode: "dark" | "light" = "dark") =>
  renderComponent(m, { theme, mode, accent: "blue", animations: true, book, snapshotDate: "2026-12-01" });

describe("text cleanup", () => {
  test("plain() drops emoji, flags, skin tones and joiners but keeps other text", () => {
    expect(plain("ECS framework for on-chain games on Stellar 🎮")).toBe("ECS framework for on-chain games on Stellar");
    expect(plain("Team 👩🏽‍💻 from 🇨🇷 Costa Rica")).toBe("Team from Costa Rica");
    expect(plain("Zero-knowledge · 零知识")).toBe("Zero-knowledge · 零知识");
  });

  test("formatHours picks a readable unit", () => {
    expect(formatHours(0.4)).toBe("24m");
    expect(formatHours(16.2)).toBe("16h");
    expect(formatHours(60)).toBe("2.5d");
    expect(formatHours(24 * 14)).toBe("14d");
  });
});

describe("project network and team", () => {
  test("a live product with a network says which one", async () => {
    const c = fixtureConfig();
    c.projects.push({ ...c.projects.find((p) => p.evidence === "product")!, id: "relay", network: "testnet", team: ["salazarsebas", "miguelnietoa"], description: "Hosted relay 🚀" });
    const snap = { ...fixtureSnapshot(), people: { salazarsebas: { login: "salazarsebas", avatar: "data:image/png;base64,AAAA" }, miguelnietoa: { login: "miguelnietoa", avatar: "" } } };
    const m = buildModels(c, snap, fixtureHistory(1)).models.find((x) => x.key === "project-relay")!;
    const d = m.data as ProjectData;
    expect(d.network).toBe("testnet");
    expect(d.description).toBe("Hosted relay");
    expect(d.team.map((p) => p.login)).toEqual(["salazarsebas", "miguelnietoa"]);
    expect(m.sources.map((s) => s.url)).toContain("https://github.com/miguelnietoa");
    for (const theme of ["instrument", "specsheet"] as const) {
      const svg = await render(m, theme);
      expect(svg).toContain("LIVE ON TESTNET");
      expect(svg).toContain("@miguelnietoa");
      expect(svg).toContain("TEAM");
      expect(() => new Resvg(svg).render()).not.toThrow();
    }
  });

  test("a network without a live site shows in the eyebrow", async () => {
    const c = fixtureConfig();
    const p = c.projects.find((x) => x.evidence === "traction")!;
    p.network = "mainnet";
    const m = buildModels(c, fixtureSnapshot(), fixtureHistory(1)).models.find((x) => x.key === `project-${p.id}`)!;
    const svg = await render(m);
    expect(svg).toContain("MAINNET");
    expect(svg).not.toContain("LIVE ON");
  });

  test("config rejects malformed footprint excludes and notable refs", () => {
    const bad = (extraYaml: string) => () => fixtureConfig(extraYaml);
    expect(bad("footprint: { exclude: [nope] }\n")).toThrow();
    expect(bad("notable: [owner/repo]\n")).toThrow();
  });

  test("fetchPerson embeds the avatar and survives a failure", async () => {
    const ok = fakeFetch([{ match: (u) => u.startsWith("https://github.com/ada.png"), respond: () => new Response(new Uint8Array([1, 2]), { headers: { "content-type": "image/png" } }) }]);
    expect((await fetchPerson("ada", ok.impl)).avatar).toBe("data:image/png;base64,AQI=");
    const down = fakeFetch([]);
    expect(await fetchPerson("ada", down.impl)).toEqual({ login: "ada", avatar: "" });
  });
});

describe("maintenance", () => {
  const now = new Date("2026-12-01T00:00:00Z");
  const pr = (login: string, created: string, merged: string, typename = "User") => ({ createdAt: created, mergedAt: merged, author: { login, __typename: typename } });

  test("reads first merges and the 90-day median merge time, skipping bots and the owner", async () => {
    let calls = 0;
    const route: Route = {
      match: (u, b) => u.endsWith("/graphql") && b.includes("pullRequests(states: MERGED"),
      respond: () => {
        calls++;
        const nodes =
          calls === 1
            ? [pr("ada", "2025-01-01T00:00:00Z", "2025-01-02T00:00:00Z"), pr("me", "2026-11-01T00:00:00Z", "2026-11-01T01:00:00Z"), pr("dependabot[bot]", "2026-11-01T00:00:00Z", "2026-11-01T00:10:00Z", "Bot")]
            : [pr("bob", "2026-11-10T00:00:00Z", "2026-11-10T10:00:00Z"), pr("cy", "2026-11-11T00:00:00Z", "2026-11-11T20:00:00Z"), pr("ada", "2026-11-12T00:00:00Z", "2026-11-12T04:00:00Z")];
        return json({ data: { repository: { pullRequests: { pageInfo: { hasNextPage: calls === 1, endCursor: "c1" }, nodes } } } });
      },
    };
    const f = fakeFetch([route]);
    const m = await fetchMaintenance(new GitHub("t", { fetch: f.impl, sleep: noSleep }), "me/engine", "me", now);
    expect(Object.keys(m.firstMerged).sort()).toEqual(["ada", "bob", "cy"]);
    expect(m.firstMerged.ada).toBe("2025-01-02T00:00:00Z");
    expect(m.medianMergeHours).toBe(10); // 4h, 10h, 20h from outside authors in the window
    expect(m.capped).toBe(false);
    expect(newContributors([m], now)).toBe(2); // ada first merged in 2025, outside the last 12 months
  });

  test("median and new contributors across repositories count each person once", () => {
    expect(median([5, 1, 3])).toBe(3);
    expect(median([1, 2, 3, 4])).toBe(2.5);
    const a = { firstMerged: { ada: "2026-06-01T00:00:00Z", bob: "2024-01-01T00:00:00Z" }, medianMergeHours: null, capped: false };
    const b = { firstMerged: { ada: "2026-09-01T00:00:00Z", bob: "2026-10-01T00:00:00Z" }, medianMergeHours: null, capped: false };
    expect(newContributors([a, b], now)).toBe(1); // bob's first merge anywhere was in 2024
  });

  test("the maintainer card shows new contributors and merge time when data exists", async () => {
    const snap = fixtureSnapshot();
    snap.repos["akkuea/akkuea"]!.maintenance = { firstMerged: { ada: "2026-10-01T00:00:00Z", bob: "2026-09-01T00:00:00Z" }, medianMergeHours: 16.4, capped: false };
    const m = buildModels(fixtureConfig(), snap, fixtureHistory(1)).models.find((x) => x.kind === "maintainer")!;
    const svg = await render(m);
    expect(svg).toContain("ONBOARDED · 12 MO");
    expect(svg).toContain("MEDIAN MERGE 16H");
    expect(svg).toContain("Maintaining projects built by");
  });
});

describe("footprint curation", () => {
  const node = (repo: string, stars: number, pushedAt: string, isArchived = false) => {
    const [owner] = repo.split("/");
    return { repository: { nameWithOwner: repo, url: `https://github.com/${repo}`, stargazerCount: stars, pushedAt, isArchived, owner: { login: owner, avatarUrl: "" } } };
  };

  test("hides excluded, archived and idle repositories from the featured list but keeps them in the total", async () => {
    const nodes = [node("a/deep", 10, "2026-11-01T00:00:00Z"), node("a/deep", 10, "2026-11-01T00:00:00Z"), node("b/old", 900, "2024-01-01T00:00:00Z"), node("c/archived", 500, "2026-11-01T00:00:00Z", true), node("d/hidden", 800, "2026-11-01T00:00:00Z"), node("e/pinned-old", 1, "2023-01-01T00:00:00Z")];
    const f = fakeFetch([{ match: (u) => u.endsWith("/graphql"), respond: () => json({ data: { search: { issueCount: nodes.length, pageInfo: { hasNextPage: false, endCursor: null }, nodes } } }) }]);
    const fp = await fetchFootprint(new GitHub("t", { fetch: f.impl, sleep: noSleep }), "me", { owners: [], repos: [], since: "2026-01-01", until: "2026-12-01", hide: ["d/hidden"], now: Date.parse("2026-12-01") }, ["e/pinned-old"], 6, f.impl);
    expect(fp.top.map((e) => e.fullName)).toEqual(["e/pinned-old", "a/deep"]);
    expect(fp.totalRepos).toBe(5);
  });
});

describe("focus card", () => {
  test("sums commits, PRs, reviews and issues per public repository", async () => {
    const by = (repo: string, n: number, isPrivate = false) => ({ repository: { nameWithOwner: repo, url: `https://github.com/${repo}`, isPrivate }, contributions: { totalCount: n } });
    const f = fakeFetch([
      {
        match: (u, b) => u.endsWith("/graphql") && b.includes("commitContributionsByRepository"),
        respond: () =>
          json({
            data: {
              user: {
                contributionsCollection: {
                  commitContributionsByRepository: [by("me/a", 60), by("me/secret", 99, true)],
                  pullRequestContributionsByRepository: [by("me/a", 10), by("org/b", 20)],
                  pullRequestReviewContributionsByRepository: [by("org/b", 10)],
                  issueContributionsByRepository: [],
                },
              },
            },
          }),
      },
    ]);
    const focus = await fetchFocus(new GitHub("t", { fetch: f.impl, sleep: noSleep }), "me", new Date("2026-12-01T00:00:00Z"));
    expect(focus.total).toBe(100);
    expect(focus.repos).toEqual([
      { fullName: "me/a", url: "https://github.com/me/a", count: 70 },
      { fullName: "org/b", url: "https://github.com/org/b", count: 30 },
    ]);
  });

  test("groups the long tail and renders in both themes", async () => {
    const repos = Array.from({ length: 8 }, (_, i) => ({ fullName: `org/repo-${i}`, url: "", count: 80 - i * 10 }));
    const snap = { ...fixtureSnapshot(), focus: { days: 90, total: repos.reduce((a, r) => a + r.count, 0), repos } };
    const m = buildModels(fixtureConfig(), snap, fixtureHistory(1)).models.find((x) => x.kind === "focus")!;
    const d = m.data as FocusData;
    expect(d.repos).toHaveLength(6);
    expect(d.repos.at(-1)!.name).toBe("3 other repositories");
    expect(d.repos.reduce((a, r) => a + r.share, 0)).toBeCloseTo(1);
    for (const theme of ["instrument", "specsheet"] as const) {
      const svg = await render(m, theme, "light");
      expect(svg).toContain("org/repo-0");
      expect(() => new Resvg(svg).render()).not.toThrow();
    }
  });

  test("no focus data, no card", () => {
    expect(buildModels(fixtureConfig(), fixtureSnapshot(), fixtureHistory(1)).models.some((m) => m.kind === "focus")).toBe(false);
  });
});

describe("notable pull requests", () => {
  test("fetches a pull request and reports a missing one as null", async () => {
    const f = fakeFetch([
      {
        match: (u, b) => u.endsWith("/graphql") && b.includes('"number":42'),
        respond: () => json({ data: { repository: { pullRequest: { title: "Add BN254 verifier", url: "https://github.com/o/r/pull/42", state: "MERGED", mergedAt: "2026-10-03T00:00:00Z", additions: 1200, deletions: 30, author: { login: "me" } } } } }),
      },
      { match: (u) => u.endsWith("/graphql"), respond: () => json({ data: { repository: { pullRequest: null } }, errors: [{ type: "NOT_FOUND", message: "nope" }] }) },
    ]);
    const gh = new GitHub("t", { fetch: f.impl, sleep: noSleep });
    const pr = await fetchNotable(gh, "o/r#42");
    expect(pr).toMatchObject({ repo: "o/r", title: "Add BN254 verifier", additions: 1200, author: "me" });
    expect(await fetchNotable(gh, "o/r#7")).toBeNull();
  });

  test("renders size and state, with sources linking to each pull request", async () => {
    const snap = {
      ...fixtureSnapshot(),
      notable: [
        { ref: "o/r#42", title: "Add BN254 verifier", url: "https://github.com/o/r/pull/42", repo: "o/r", state: "MERGED" as const, mergedAt: "2026-10-03T00:00:00Z", additions: 1200, deletions: 30, author: "me" },
        { ref: "o/s#9", title: "Draft: batch proofs", url: "https://github.com/o/s/pull/9", repo: "o/s", state: "OPEN" as const, mergedAt: null, additions: 5, deletions: 0, author: "me" },
      ],
    };
    const m = buildModels(fixtureConfig(), snap, fixtureHistory(1)).models.find((x) => x.kind === "notable")!;
    expect((m.data as NotableData).items[0]!.status).toBe("Merged OCT 2026");
    expect(m.sources.map((s) => s.url)).toEqual(["https://github.com/o/r/pull/42", "https://github.com/o/s/pull/9"]);
    for (const theme of ["instrument", "specsheet"] as const) {
      const svg = await render(m, theme);
      expect(svg).toContain("+1,200");
      expect(svg).toContain("MERGED OCT 2026");
      expect(svg).toContain("OPEN");
      expect(() => new Resvg(svg).render()).not.toThrow();
    }
  });
});
