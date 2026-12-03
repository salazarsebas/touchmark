/** Renders the Touchmark logo files into docs/brand. Run with `bun run logo`. */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { Resvg } from "@resvg/resvg-js";
import * as hb from "harfbuzzjs";

const root = join(import.meta.dir, "..");
const out = join(root, "docs", "brand");
mkdirSync(out, { recursive: true });

const PALETTE = {
  dark: { text: "#e8edf5", frame: "#8995aa", accent: "#6aaeff", tile: "#06080c", tileEdge: "#1c2230" },
  light: { text: "#0d1420", frame: "#566276", accent: "#004D98", tile: "#fbfcfd", tileEdge: "#d8dee8" },
};
type Mode = keyof typeof PALETTE;

const r = (v: number) => Math.round(v * 100) / 100;

/**
 * The mark: the corner brackets that frame every Touchmark card, around the "verified" dot.
 * Drawn in a 64-unit box.
 */
function mark(mode: Mode, x: number, y: number, size: number): string {
  const c = PALETTE[mode];
  const s = size / 64;
  const arm = 15;
  const inset = 8;
  const w = 4.6;
  const corners = [
    `M${inset} ${inset + arm}V${inset}H${inset + arm}`,
    `M${64 - inset - arm} ${inset}H${64 - inset}V${inset + arm}`,
    `M${64 - inset} ${64 - inset - arm}V${64 - inset}H${64 - inset - arm}`,
    `M${inset + arm} ${64 - inset}H${inset}V${64 - inset - arm}`,
  ].join("");
  return (
    `<g transform="translate(${r(x)} ${r(y)}) scale(${r(s)})">` +
    `<path d="${corners}" fill="none" stroke="${c.frame}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<circle cx="32" cy="32" r="13" fill="${c.accent}" fill-opacity=".18"/>` +
    `<circle cx="32" cy="32" r="7.5" fill="${c.accent}"/>` +
    `</g>`
  );
}

/** Outlines text with HarfBuzz so the wordmark doesn't depend on installed fonts. */
function outline(text: string, fontFile: string, size: number, x: number, baseline: number, tracking: number): { d: string; width: number } {
  const data = readFileSync(join(root, "fonts", fontFile));
  const face = new hb.Face(new hb.Blob(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength)));
  const font = new hb.Font(face);
  const buf = new hb.Buffer();
  buf.addText(text);
  buf.guessSegmentProperties();
  hb.shape(font, buf);
  const scale = size / face.upem;
  let pen = 0;
  let d = "";
  const infos = buf.getGlyphInfos();
  buf.getGlyphPositions().forEach((p, i) => {
    const path = font.glyphToPath(infos[i]!.codepoint);
    const gx = x + (pen + p.xOffset) * scale;
    // Glyph outlines are y-up in font units; flip them onto the SVG baseline.
    d += path.replace(/(-?\d*\.?\d+)\s*,?\s*(-?\d*\.?\d+)/g, (_, px: string, py: string) => `${r(gx + Number(px) * scale)} ${r(baseline - Number(py) * scale)}`);
    pen += p.xAdvance + tracking * face.upem;
  });
  return { d, width: (pen - tracking * face.upem) * scale };
}

function svg(w: number, h: number, body: string, title: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${title}"><title>${title}</title>${body}</svg>\n`;
}

const files: Record<string, string> = {};

// Square tile, for avatars, favicons and the Marketplace.
for (const mode of ["dark", "light"] as const) {
  const c = PALETTE[mode];
  files[`mark-${mode}.svg`] = svg(128, 128, `<rect x="1" y="1" width="126" height="126" rx="28" fill="${c.tile}" stroke="${c.tileEdge}" stroke-width="2"/>${mark(mode, 20, 20, 88)}`, "Touchmark");
}

// Horizontal lockup: mark + wordmark, transparent background.
for (const mode of ["dark", "light"] as const) {
  const c = PALETTE[mode];
  const H = 96;
  const word = outline("Touchmark", "Inter-SemiBold.ttf", 52, 92, 67, -0.02);
  const W = Math.ceil(92 + word.width + 6);
  files[`lockup-${mode}.svg`] = svg(W, H, `${mark(mode, 6, 16, 64)}<path d="${word.d}" fill="${c.text}"/>`, "Touchmark");
}

for (const [name, content] of Object.entries(files)) {
  writeFileSync(join(out, name), content);
  const font = { loadSystemFonts: false };
  writeFileSync(join(out, name.replace(".svg", ".png")), new Resvg(content, { fitTo: { mode: "zoom", value: name.startsWith("mark") ? 4 : 3 }, font }).render().asPng());
}
console.log(`wrote ${Object.keys(files).length * 2} files to docs/brand`);
