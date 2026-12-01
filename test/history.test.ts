import { describe, expect, test } from "bun:test";
import type { Snapshot } from "../src/data/snapshot";
import { appendSnapshot, delta, flatten, type History, series } from "../src/history/history";

function snap(date: string, forks: number): Snapshot {
  return {
    takenAt: `${date}T06:00:00.000Z`,
    user: { login: "me", name: "Me", createdAt: "2024-01-01T00:00:00Z", mergedPrs: 10, reviewsLifetime: 5, reviewsLastYear: 4 },
    repos: { "me/a": { fullName: "me/a", url: "", description: "", stars: 1, forks, releases: 0, contributors: ["x", "y"], mergedPrs: 3, thirdPartyMergedPrs: 2 } },
    packages: { "crates:a": { registry: "crates", name: "a", url: "", downloads: 100, recent: 40, recentWindow: "90d" } },
    footprint: { top: [], totalRepos: 0 },
    stack: [],
    urls: {},
  };
}

function daily(count: number, start = "2026-01-01"): History {
  let h: History = [];
  for (let i = 0; i < count; i++) {
    const d = new Date(Date.parse(start) + i * 86_400_000).toISOString().slice(0, 10);
    h = appendSnapshot(h, snap(d, 100 + i));
  }
  return h;
}

describe("history", () => {
  test("flatten produces stable keys", () => {
    const v = flatten(snap("2026-01-01", 7));
    expect(v["repo:me/a:forks"]).toBe(7);
    expect(v["repo:me/a:contributors"]).toBe(2);
    expect(v["pkg:crates:a:downloads"]).toBe(100);
    expect(v["pkg:crates:a:recent"]).toBe(40);
    expect(v["user:merged_prs"]).toBe(10);
    expect(v["user:reviews"]).toBe(5);
    expect(v["agg:forks"]).toBe(7);
    expect(v["agg:contributors"]).toBe(2);
    expect(v["agg:downloads"]).toBe(100);
  });

  test("same UTC day replaces the earlier point", () => {
    let h = appendSnapshot([], snap("2026-01-01", 1));
    h = appendSnapshot(h, snap("2026-01-01", 2));
    expect(h.length).toBe(1);
    expect(h[0]!.values["repo:me/a:forks"]).toBe(2);
  });

  test("keeps only the last 400 days", () => {
    const h = daily(401);
    expect(h.length).toBe(400);
    expect(h[0]!.date).toBe("2026-01-02");
  });

  test("delta is null with fewer than 7 points", () => {
    expect(delta(daily(6), "repo:me/a:forks", 30)).toBeNull();
  });

  test("delta is null when no point is old enough", () => {
    expect(delta(daily(20), "repo:me/a:forks", 30)).toBeNull();
  });

  test("delta compares against the newest point at least N days old", () => {
    expect(delta(daily(40), "repo:me/a:forks", 30)).toBe(30);
  });

  test("series is chronological and limited to the window", () => {
    const s = series(daily(40), "repo:me/a:forks", 10);
    expect(s).toEqual([129, 130, 131, 132, 133, 134, 135, 136, 137, 138, 139]);
  });
});
