/** Renders fixture components in every theme and mode to preview/*.png for visual review. */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { Resvg } from "@resvg/resvg-js";
import { buildModels } from "../src/model/models";
import { FontBook } from "../src/render/fonts";
import { renderComponent } from "../src/render/render";
import { fixtureConfig, fixtureHistory, fixtureSnapshot } from "../test/helpers/fixtures";

const root = join(import.meta.dir, "..");
const out = join(root, "preview");
mkdirSync(out, { recursive: true });
const fontFiles = ["Inter-Regular", "Inter-Medium", "Inter-SemiBold", "JetBrainsMono-Regular", "JetBrainsMono-Medium"].map((f) => join(root, "fonts", `${f}.ttf`));
const book = await FontBook.load(new URL("../fonts/", import.meta.url));
const only = process.argv[2];

const snap = fixtureSnapshot("2026-12-01", 59);
const { models } = buildModels(fixtureConfig(), snap, fixtureHistory(60));
for (const theme of ["instrument", "specsheet"] as const)
  for (const mode of ["dark", "light"] as const)
    for (const m of models) {
      if (only && !m.key.includes(only)) continue;
      const svg = await renderComponent(m, { theme, mode, accent: "blue", animations: false, book, snapshotDate: "2026-12-01" });
      writeFileSync(join(out, `${m.key}-${theme}-${mode}.svg`), svg);
      const png = new Resvg(svg, { fitTo: { mode: "zoom", value: 1.5 }, font: { fontFiles, loadSystemFonts: false, defaultFontFamily: "Inter" } }).render().asPng();
      writeFileSync(join(out, `${m.key}-${theme}-${mode}.png`), png);
      console.log(`${m.key}-${theme}-${mode}: ${(svg.length / 1024).toFixed(1)} KB`);
    }
