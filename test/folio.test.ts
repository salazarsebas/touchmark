import { beforeAll, describe, expect, test } from "bun:test";
import { Resvg } from "@resvg/resvg-js";
import { buildModels } from "../src/model/models";
import { balanceText, wrapText } from "../src/render/text";
import { FontBook } from "../src/render/fonts";
import { contrast, tokens } from "../src/render/palette";
import { renderComponent } from "../src/render/render";
import { fixtureConfig, fixtureHistory, fixtureSnapshot } from "./helpers/fixtures";

let book: FontBook;
beforeAll(async () => {
  book = await FontBook.load(new URL("../fonts/", import.meta.url));
});

const snap = () => ({
  ...fixtureSnapshot(),
  stack: [
    { name: "TypeScript", color: "#3178c6", share: 0.773 },
    { name: "Rust", color: "#dea584", share: 0.2 },
    { name: "Astro", color: "#ff5a03", share: 0.004 },
  ],
});

describe("folio theme", () => {
  test("uses sentence-case Inter labels and a readable footer", async () => {
    const { models } = buildModels(fixtureConfig(), snap(), fixtureHistory(1));
    const svg = await renderComponent(models.find((m) => m.kind === "maintainer")!, { theme: "folio", mode: "dark", accent: "mono", animations: true, book, snapshotDate: "2026-12-03" });
    expect(svg).toContain(">Contributors by repository<");
    expect(svg).not.toContain("CONTRIBUTORS BY REPOSITORY");
    expect(svg).toContain(">Updated Dec 3, 2026<");
    expect(svg).toContain(">Source · api.github.com<");
    expect(svg).toContain(">Verified<");
    expect(() => new Resvg(svg).render()).not.toThrow();
  });

  test("shades languages in ink and rounds shares", async () => {
    const { models } = buildModels(fixtureConfig(), snap(), fixtureHistory(1));
    const stack = models.find((m) => m.kind === "stack")!;
    const folio = await renderComponent(stack, { theme: "folio", mode: "light", accent: "mono", animations: true, book, snapshotDate: "2026-12-03" });
    const instrument = await renderComponent(stack, { theme: "instrument", mode: "light", accent: "blue", animations: true, book, snapshotDate: "2026-12-03" });
    expect(folio).not.toContain("#3178c6");
    expect(instrument).toContain("#3178c6");
    expect(folio).toContain(">77%<");
    expect(folio).toContain("&lt;1%");
  });

  test("the mono accent and the folio palette keep AA contrast in both modes", () => {
    for (const mode of ["dark", "light"] as const) {
      const t = tokens("folio", mode, "mono");
      expect(contrast(t.text, t.bg)).toBeGreaterThan(7);
      expect(contrast(t.muted, t.bg)).toBeGreaterThan(4.5);
    }
  });
});

describe("balanced wrapping", () => {
  test("keeps the line count and avoids a lone last word", async () => {
    const thesis = "I build open-source infrastructure for problems that don't have good solutions yet, at the intersection of ZK cryptography, blockchain and AI.";
    const greedy = wrapText(book, "sans-400", 14, thesis, 420, 4);
    const balanced = balanceText(book, "sans-400", 14, thesis, 420, 4);
    expect(balanced.length).toBe(greedy.length);
    expect(balanced.join(" ")).toBe(greedy.join(" "));
    const shortest = (l: string[]) => Math.min(...l.map((s) => book.measure("sans-400", 14, s)));
    expect(shortest(balanced)).toBeGreaterThan(shortest(greedy));
  });
});
