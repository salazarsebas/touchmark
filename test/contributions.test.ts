import { beforeAll, describe, expect, test } from "bun:test";
import { Resvg } from "@resvg/resvg-js";
import { fetchCalendar } from "../src/data/calendar";
import { GitHub } from "../src/data/github";
import { buildModels } from "../src/model/models";
import { planSnake } from "../src/render/snake";
import { FontBook } from "../src/render/fonts";
import { renderComponent } from "../src/render/render";
import { fakeFetch, gql } from "./helpers/fake-fetch";
import { fixtureConfig, fixtureHistory, fixtureSnapshot } from "./helpers/fixtures";

let book: FontBook;
beforeAll(async () => {
  book = await FontBook.load(new URL("../fonts/", import.meta.url));
});

/** 53 weeks x 7 days with a deterministic, realistic-looking pattern. */
export function demoLevels(): number[][] {
  return Array.from({ length: 53 }, (_, w) => Array.from({ length: 7 }, (_, d) => ((w * 7 + d) * 2654435761) % 97 < 55 ? ((w + d) % 4) + 1 : 0));
}

describe("fetchCalendar", () => {
  test("maps GitHub contribution levels to 0-4 per day", async () => {
    const f = fakeFetch([
      gql("contributionCalendar", {
        user: {
          contributionsCollection: {
            contributionCalendar: {
              totalContributions: 1234,
              weeks: [
                { contributionDays: [{ date: "2025-12-01", contributionCount: 0, contributionLevel: "NONE" }, { date: "2025-12-02", contributionCount: 9, contributionLevel: "FOURTH_QUARTILE" }] },
                { contributionDays: [{ date: "2025-12-07", contributionCount: 2, contributionLevel: "FIRST_QUARTILE" }] },
              ],
            },
          },
        },
      }),
    ]);
    const cal = await fetchCalendar(new GitHub("t", { fetch: f.impl, sleep: async () => {} }), "me");
    expect(cal.total).toBe(1234);
    expect(cal.weeks).toEqual([[0, 4], [1]]);
    expect(cal.start).toBe("2025-12-01");
  });
});

describe("planSnake", () => {
  test("eats every active cell, moves one cell at a time and returns to the start", () => {
    const levels = demoLevels();
    const plan = planSnake(levels);
    const active = levels.flatMap((col, x) => col.flatMap((l, y) => (l > 0 ? [`${x},${y}`] : [])));
    expect(Object.keys(plan.eatenAt).sort()).toEqual(active.sort());
    for (let i = 1; i < plan.points.length; i++) {
      const [a, b] = [plan.points[i - 1]!, plan.points[i]!];
      expect(a.x === b.x || a.y === b.y).toBe(true);
    }
    expect(plan.points[0]).toEqual(plan.points.at(-1)!);
    expect(plan.steps).toBeGreaterThan(active.length - 1);
  });

  test("an empty calendar yields no path", () => {
    expect(planSnake([[0, 0], [0, 0]]).points.length).toBe(0);
  });
});

describe("contributions card", () => {
  function model() {
    const snap = fixtureSnapshot();
    snap.calendar = { total: 1234, start: "2025-12-01", weeks: demoLevels() };
    return buildModels(fixtureConfig(), snap, fixtureHistory(1)).models.find((m) => m.key === "contributions")!;
  }

  test("is built when the calendar is available", () => {
    const m = model();
    expect(m).toBeDefined();
    expect(m.alt).toContain("1k+ contributions");
  });

  for (const theme of ["instrument", "specsheet"] as const)
    for (const mode of ["dark", "light"] as const)
      test(`${theme}/${mode} renders under 60 KB with an animated snake`, async () => {
        const svg = await renderComponent(model(), { theme, mode, accent: "blue", animations: true, book, snapshotDate: "2026-12-01" });
        expect(svg.length).toBeLessThan(60 * 1024);
        expect(svg).toContain("@keyframes tm-snake");
        expect(svg).toContain("prefers-reduced-motion");
        expect(new Resvg(svg).render().asPng().length).toBeGreaterThan(1000);
      });

  test("snake body segments trail the head by exactly one step each", async () => {
    const svg = await renderComponent(model(), { theme: "instrument", mode: "dark", accent: "blue", animations: true, book, snapshotDate: "2026-12-01" });
    const delays = [...svg.matchAll(/class="tm-seg" style="animation-delay:([\d.]+)s"/g)].map((m) => Number(m[1])).sort((a, b) => a - b);
    expect(delays.length).toBe(5);
    const step = delays[1]! - delays[0]!;
    expect(step).toBeGreaterThan(0);
    for (let i = 1; i < delays.length; i++) expect(delays[i]! - delays[i - 1]!).toBeCloseTo(step, 2);
  });

  test("animations off draws the calendar without a snake", async () => {
    const svg = await renderComponent(model(), { theme: "instrument", mode: "dark", accent: "blue", animations: false, book, snapshotDate: "2026-12-01" });
    expect(svg).not.toContain("@keyframes");
    expect(svg).not.toContain("tm-seg");
  });
});
