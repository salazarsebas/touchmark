import { beforeAll, describe, expect, test } from "bun:test";
import { Resvg } from "@resvg/resvg-js";
import { buildModels, roundForAlt } from "../src/model/models";
import { FontBook } from "../src/render/fonts";
import { renderComponent } from "../src/render/render";
import { fixtureConfig, fixtureHistory, fixtureSnapshot } from "./helpers/fixtures";

let book: FontBook;
beforeAll(async () => {
  book = await FontBook.load(new URL("../fonts/", import.meta.url));
});

const opts = (extra = {}) => ({ theme: "instrument" as const, mode: "dark" as const, accent: "blue" as const, animations: true, book, snapshotDate: "2026-12-01", ...extra });

function model(key: string, days = 1, extra = "") {
  const cfg = fixtureConfig(extra);
  const snap = fixtureSnapshot("2026-12-01", days - 1);
  const { models, warnings } = buildModels(cfg, snap, fixtureHistory(days));
  const m = models.find((x) => x.key === key);
  if (!m) throw new Error(`no model ${key}; have ${models.map((x) => x.key).join(",")}`);
  return { m, warnings };
}

async function render(key: string, days = 1, extra = "", o = {}) {
  return renderComponent(model(key, days, extra).m, opts(o));
}

describe("roundForAlt", () => {
  test("rounds down to stable thresholds", () => {
    expect(roundForAlt(7)).toBe("7");
    expect(roundForAlt(42)).toBe("40+");
    expect(roundForAlt(427)).toBe("400+");
    expect(roundForAlt(2165)).toBe("2k+");
    expect(roundForAlt(12_400)).toBe("12k+");
  });
});

describe("formatMonth", () => {
  test("handles year, month and day precision", async () => {
    const { formatMonth } = await import("../src/model/format");
    expect(formatMonth("2026")).toBe("2026");
    expect(formatMonth("2026-05")).toBe("May 2026");
    expect(formatMonth("2026-03-14")).toBe("Mar 2026");
  });
});

describe("header", () => {
  test("shows the four chosen metrics with exact values", async () => {
    const svg = await render("header");
    expect(svg).toContain("Sebastián Salazar");
    expect(svg).toContain(">405<"); // distinct contributors across tracked repos (298 + 107 distinct logins)
    expect(svg).toContain(">530<"); // forks 373 + 157
    expect(svg).toContain(">1,105<");
    expect(svg).toContain(">2,165<");
    expect(svg).toContain("VERIFIED");
  });

  test("alt text uses rounded figures", () => {
    const { m } = model("header");
    expect(m.alt).toContain("400+ contributors");
    expect(m.alt).not.toContain("405");
  });
});

describe("project", () => {
  test("long descriptions wrap to at most two lines", async () => {
    const config = fixtureConfig();
    config.projects.push({ ...config.projects[1]!, id: "long", description: "word ".repeat(60).trim() });
    const built = buildModels(config, fixtureSnapshot(), fixtureHistory(1)).models.find((x) => x.key === "project-long")!;
    const out = await renderComponent(built, opts());
    const lines = [...out.matchAll(/class="tm-desc"[^>]*>([^<]*)</g)].map((x) => x[1]!);
    expect(lines.length).toBe(2);
    expect(lines[1]!.endsWith("…")).toBe(true);
  });

  test("first run has no delta and no sparkline", async () => {
    const svg = await render("project-cougr", 1);
    expect(svg).not.toContain("▲");
    expect(svg).not.toContain("<polyline");
  });

  test("40 days of history show deltas and a sparkline", async () => {
    const svg = await render("project-cougr", 40);
    expect(svg).toContain("▲");
    expect(svg).toContain("30d");
    expect(svg).toContain("<polyline");
  });

  test("auto-picked metrics put recent downloads first", () => {
    const { m } = model("project-cougr");
    const labels = (m.data as { metrics: { label: string }[] }).metrics.map((x) => x.label);
    expect(labels[0]).toBe("Downloads · 90d");
    expect(labels.length).toBeLessThanOrEqual(4);
  });

  test("weak explicit metric triggers a warning", () => {
    const { warnings } = model("project-cougr", 1, "");
    expect(warnings.filter((w) => w.includes("cougr")).length).toBe(0);
    const cfg = fixtureConfig();
    cfg.projects[1]!.metrics = ["releases"];
    const w = buildModels(cfg, fixtureSnapshot(), fixtureHistory(1)).warnings;
    expect(w.some((x) => x.includes("cougr") && x.includes("recognition"))).toBe(true);
  });

  test("product card shows Live only when the URL check passed", async () => {
    const live = await render("project-lumenwipe");
    expect(live).toContain("LIVE");
    expect(live).toContain("Round 44");
    const cfg = fixtureConfig();
    const snap = fixtureSnapshot();
    snap.urls["https://lumenwipe.com"] = false;
    const m = buildModels(cfg, snap, fixtureHistory(1)).models.find((x) => x.key === "project-lumenwipe")!;
    expect(await renderComponent(m, opts())).not.toContain("LIVE");
  });

  test("project link and sources point at the data", () => {
    const { m } = model("project-cougr");
    expect(m.link).toBe("https://github.com/salazarsebas/cougr");
    expect(m.sources.map((s) => s.url)).toContain("https://crates.io/crates/cougr-core");
  });
});

describe("output budget", () => {
  for (const theme of ["instrument", "specsheet"] as const)
    for (const mode of ["dark", "light"] as const)
      for (const key of ["header", "project-akkuea", "project-cougr", "project-lumenwipe"])
        test(`${key} ${theme}/${mode} is under 60 KB and renders`, async () => {
          const svg = await render(key, 40, "", { theme, mode });
          expect(svg.length).toBeLessThan(60 * 1024);
          expect(svg).toContain("@font-face");
          expect(new Resvg(svg).render().asPng().length).toBeGreaterThan(1000);
        });

  test("animations off removes keyframes", async () => {
    const svg = await render("project-cougr", 40, "", { animations: false });
    expect(svg).not.toContain("@keyframes");
  });
});
