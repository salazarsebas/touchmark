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
const PIXEL = "";
snap.footprint = {
  totalRepos: 95,
  top: [
    { fullName: "elizaOS/eliza", url: "", stars: 19938, mergedPrs: 1, ownerAvatar: PIXEL },
    { fullName: "electric-capital/open-dev-data", url: "", stars: 1972, mergedPrs: 1, ownerAvatar: PIXEL },
    { fullName: "OFFER-HUB/offer-hub-monorepo", url: "", stars: 58, mergedPrs: 34, ownerAvatar: PIXEL },
    { fullName: "safetrustcr/frontend-SafeTrust", url: "", stars: 42, mergedPrs: 5, ownerAvatar: PIXEL },
    { fullName: "Kaizenode/starkiro", url: "", stars: 37, mergedPrs: 1, ownerAvatar: PIXEL },
    { fullName: "Kaizenode/SafeSwap", url: "", stars: 27, mergedPrs: 1, ownerAvatar: PIXEL },
  ],
};
snap.stack = [
  { name: "TypeScript", color: "#3178c6", share: 0.62 },
  { name: "Rust", color: "#dea584", share: 0.13 },
  { name: "Solidity", color: "#AA6746", share: 0.1 },
  { name: "Python", color: "#3572A5", share: 0.07 },
  { name: "Cairo", color: "#ff4a48", share: 0.04 },
  { name: "JavaScript", color: "#f1e05a", share: 0.02 },
  { name: "Shell", color: "#89e051", share: 0.01 },
  { name: "Noir", color: "#2f1f49", share: 0.01 },
];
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
