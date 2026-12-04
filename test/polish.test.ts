import { beforeAll, describe, expect, test } from "bun:test";
import { buildModels } from "../src/model/models";
import { applyBlocks, buildBlocks } from "../src/output/readme";
import { FontBook } from "../src/render/fonts";
import { renderComponent } from "../src/render/render";
import { fixtureConfig, fixtureHistory, fixtureSnapshot } from "./helpers/fixtures";

let book: FontBook;
beforeAll(async () => {
  book = await FontBook.load(new URL("../fonts/", import.meta.url));
});

describe("traceable header sources", () => {
  test("header links each figure to a page that shows it", () => {
    const m = buildModels(fixtureConfig(), fixtureSnapshot(), fixtureHistory(1)).models.find((x) => x.key === "header")!;
    const urls = m.sources.map((s) => s.url);
    // Contributors and forks are both on the default header, so each repository gets one link to its page.
    expect(urls).toContain("https://github.com/akkuea/akkuea");
    expect(new Set(urls).size).toBe(urls.length);
    expect(urls.some((u) => u.startsWith("https://github.com/search?") && decodeURIComponent(u).includes("is:merged author:salazarsebas"))).toBe(true);
  });

  test("with a single repository metric the header links straight to that figure", () => {
    const cfg = fixtureConfig("header: { metrics: [forks, merged_prs] }\n");
    const m = buildModels(cfg, fixtureSnapshot(), fixtureHistory(1)).models.find((x) => x.key === "header")!;
    expect(m.sources.map((s) => s.url)).toContain("https://github.com/salazarsebas/cougr/network/members");
  });
});

describe("non-Latin text", () => {
  test("characters missing from the font are measured as full-width, not as .notdef", () => {
    expect(book.measure("sans-400", 20, "開発者")).toBeGreaterThanOrEqual(3 * 20 * 0.95);
    expect(book.measure("sans-400", 20, "🚀")).toBeGreaterThanOrEqual(20 * 0.95);
  });
});

describe("project markers", () => {
  test("a project placed with its own marker is not repeated by the projects marker", () => {
    const { models } = buildModels(fixtureConfig(), fixtureSnapshot(), fixtureHistory(1));
    const blocks = buildBlocks(models, "https://x");
    const r = applyBlocks("<!-- touchmark:project-cougr --><!-- /touchmark -->\n<!-- touchmark:projects --><!-- /touchmark -->", blocks);
    expect(r.text.split("project-cougr-light.svg").length - 1).toBe(1);
    expect(r.text).toContain("project-akkuea-light.svg");
  });
});

describe("escaping", () => {
  test("language colors from the API are escaped", async () => {
    const snap = fixtureSnapshot();
    snap.stack = [{ name: "Evil", color: '#fff"/><script>alert(1)</script>', share: 1 }];
    const m = buildModels(fixtureConfig(), snap, fixtureHistory(1)).models.find((x) => x.key === "stack")!;
    const svg = await renderComponent(m, { theme: "instrument", mode: "dark", accent: "blue", animations: false, book, snapshotDate: "2026-12-01" });
    expect(svg).not.toContain("<script>");
  });
});
