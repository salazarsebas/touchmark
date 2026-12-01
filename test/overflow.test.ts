import { beforeAll, describe, expect, test } from "bun:test";
import { buildModels } from "../src/model/models";
import { FontBook } from "../src/render/fonts";
import { tokens } from "../src/render/palette";
import { renderComponent } from "../src/render/render";
import { getTheme } from "../src/render/themes";
import { fixtureConfig, fixtureHistory, fixtureSnapshot } from "./helpers/fixtures";

let book: FontBook;
beforeAll(async () => {
  book = await FontBook.load(new URL("../fonts/", import.meta.url));
});

const texts = (svg: string) => [...svg.matchAll(/<text ([^>]*)>([^<]*)<\/text>/g)].map((m) => ({ attrs: m[1]!, content: m[2]! }));

async function render(mutate: (c: ReturnType<typeof fixtureConfig>) => void, key: string, theme: "instrument" | "specsheet" = "instrument") {
  const cfg = fixtureConfig();
  mutate(cfg);
  const m = buildModels(cfg, fixtureSnapshot(), fixtureHistory(1)).models.find((x) => x.key === key)!;
  return renderComponent(m, { theme, mode: "dark", accent: "blue", animations: false, book, snapshotDate: "2026-12-01" });
}

describe("overflow", () => {
  for (const theme of ["instrument", "specsheet"] as const) {
    test(`${theme}: very long header name and role are ellipsized`, async () => {
      const svg = await render((c) => {
        c.profile.name = "Maximiliano Alejandro de la Santísima Trinidad Fernández-Villavicencio";
        c.profile.role = "Principal Distinguished Senior Staff Engineer and Founder of Several Laboratories, Studios and Collectives";
      }, "header", theme);
      const t = texts(svg);
      expect(t.some((x) => x.content.startsWith("Maximiliano") && x.content.endsWith("…"))).toBe(true);
      expect(t.some((x) => x.content.startsWith("PRINCIPAL") && x.content.endsWith("…"))).toBe(true);
    });

    test(`${theme}: a long stack list does not run into the status tag`, async () => {
      const svg = await render((c) => {
        c.projects[1]!.stack = ["Rust", "Soroban", "ZK", "WASM", "TypeScript", "Noir", "Cairo", "Groth16", "UltraHonk", "RISC Zero", "Python"];
      }, "project-cougr", theme);
      if (theme === "instrument") expect(texts(svg).some((x) => x.content.startsWith("CGR-ECS") && x.content.endsWith("…"))).toBe(true);
      else expect(texts(svg).some((x) => /^\+\d+$/.test(x.content))).toBe(true);
    });

    test(`${theme}: a long footer source list is ellipsized before the snapshot label`, async () => {
      const svg = await render((c) => {
        c.projects[1]!.packages = [
          { registry: "crates", name: "cougr-core-extremely-long-package-name" },
          { registry: "crates", name: "cougr-runtime-another-very-long-package-name" },
          { registry: "crates", name: "cougr-zk-proofs-yet-another-package" },
        ];
      }, "project-cougr", theme);
      expect(texts(svg).some((x) => x.content.startsWith("SRC ") && x.content.endsWith("…"))).toBe(true);
    });
  }
});

describe("declines", () => {
  test("negative deltas are not drawn in the positive color", () => {
    for (const name of ["instrument", "specsheet"] as const) {
      const theme = getTheme(name, book);
      const t = tokens(name, "dark", "blue");
      const out = theme.metric({ x: 0, y: 0, w: 200, t, label: "FORKS", value: "12", delta: "▼ 3 · 30d" });
      expect(out).toContain("▼ 3 · 30d");
      expect(out).not.toContain(`fill="${t.positive}"`);
    }
  });
});
