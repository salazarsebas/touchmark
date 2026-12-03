import { beforeAll, describe, expect, test } from "bun:test";
import { Resvg } from "@resvg/resvg-js";
import { buildModels } from "../src/model/models";
import { FontBook } from "../src/render/fonts";
import { renderComponent } from "../src/render/render";
import { fixtureConfig, fixtureHistory, fixtureSnapshot } from "./helpers/fixtures";

let book: FontBook;
beforeAll(async () => {
  book = await FontBook.load(new URL("../fonts/", import.meta.url));
});

const PIXEL = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

function snapWithExtras() {
  const s = fixtureSnapshot();
  s.footprint = {
    totalRepos: 95,
    top: [
      { fullName: "elizaOS/eliza", url: "https://github.com/elizaOS/eliza", stars: 19938, mergedPrs: 1, ownerAvatar: PIXEL },
      { fullName: "electric-capital/open-dev-data", url: "https://github.com/electric-capital/open-dev-data", stars: 1972, mergedPrs: 1, ownerAvatar: PIXEL },
      { fullName: "OFFER-HUB/offer-hub-monorepo", url: "https://github.com/OFFER-HUB/offer-hub-monorepo", stars: 58, mergedPrs: 34, ownerAvatar: "" },
    ],
  };
  s.stack = [
    { name: "TypeScript", color: "#3178c6", share: 0.5 },
    { name: "Rust", color: "#dea584", share: 0.3 },
    { name: "Cairo", color: "#ff4a48", share: 0.2 },
  ];
  return s;
}

const opts = (o = {}) => ({ theme: "instrument" as const, mode: "dark" as const, accent: "blue" as const, animations: true, book, snapshotDate: "2026-12-01", ...o });

function models(snap = snapWithExtras()) {
  return buildModels(fixtureConfig(), snap, fixtureHistory(1));
}

describe("maintainer", () => {
  test("shows reviews, third-party PRs and contributors", async () => {
    const m = models().models.find((x) => x.key === "maintainer")!;
    const svg = await renderComponent(m, opts());
    expect(svg).toContain(">1,016<");
    expect(svg).toContain(">521<");
    expect(svg).toContain(">674<"); // 521 + 153 third-party merged PRs
    expect(svg).toContain(">akkuea<");
    expect(m.alt).toContain("1k+ pull request reviews");
  });
});

test("maintainer breakdown lists repositories without outside contributors last", () => {
  const cfg = fixtureConfig();
  cfg.maintained.push("me/solo");
  const s = snapWithExtras();
  s.repos["me/solo"] = { fullName: "me/solo", url: "https://github.com/me/solo", description: "", stars: 5, forks: 1, releases: 0, contributors: [], mergedPrs: 0, thirdPartyMergedPrs: 0 };
  const m = buildModels(cfg, s, fixtureHistory(1)).models.find((x) => x.key === "maintainer")!;
  // Solo repositories stay in the breakdown (rendered as "solo") so the card covers every maintained repo.
  const repos = (m.data as { repos: { name: string; contributors: number }[] }).repos;
  expect(repos.find((r) => r.name === "solo")?.contributors).toBe(0);
  expect(repos.at(-1)!.name).toBe("solo");
});

describe("footprint", () => {
  test("lists repos with stars and merged PR counts", async () => {
    const m = models().models.find((x) => x.key === "footprint")!;
    const svg = await renderComponent(m, opts());
    expect(svg).toContain("elizaOS/eliza");
    expect(svg).toContain("19.9k");
    expect(svg).toContain("34 merged PRs");
    expect(svg).toContain("+ 92 more repositories");
    expect(svg).toContain("<image");
  });

  test("is skipped with a warning when empty", () => {
    const s = fixtureSnapshot();
    const r = models(s);
    expect(r.models.find((x) => x.key === "footprint")).toBeUndefined();
    expect(r.warnings.some((w) => w.includes("footprint"))).toBe(true);
  });
});

describe("achievements", () => {
  test("are ordered newest first", async () => {
    const m = models().models.find((x) => x.key === "achievements")!;
    const svg = await renderComponent(m, opts());
    expect(svg.indexOf("Round 44")).toBeLessThan(svg.indexOf("Pulso"));
    expect(svg).toContain("EVIDENCE");
  });

  test("an unreachable evidence URL drops its check mark and warns", async () => {
    const s = snapWithExtras();
    s.urls["https://example.org/pulso"] = false;
    const r = models(s);
    const m = r.models.find((x) => x.key === "achievements")!;
    const checks = ((await renderComponent(m, opts())).match(/class="tm-check"/g) ?? []).length;
    expect(checks).toBe(1);
    expect(r.warnings.some((w) => w.includes("pulso"))).toBe(true);
  });
});

describe("stack", () => {
  test("legend lists every language with its share", async () => {
    const m = models().models.find((x) => x.key === "stack")!;
    const svg = await renderComponent(m, opts());
    for (const l of ["TypeScript", "Rust", "Cairo"]) expect(svg).toContain(l);
    expect(svg).toContain("50.0%");
  });

  test("is skipped when empty", () => {
    const s = snapWithExtras();
    s.stack = [];
    expect(models(s).models.find((x) => x.key === "stack")).toBeUndefined();
  });
});

describe("budget", () => {
  for (const theme of ["instrument", "specsheet"] as const)
    for (const mode of ["dark", "light"] as const)
      for (const key of ["maintainer", "footprint", "achievements", "stack"])
        test(`${key} ${theme}/${mode} under 60 KB and renders`, async () => {
          const m = models().models.find((x) => x.key === key)!;
          const svg = await renderComponent(m, opts({ theme, mode }));
          expect(svg.length).toBeLessThan(60 * 1024);
          expect(new Resvg(svg).render().asPng().length).toBeGreaterThan(1000);
        });
});
