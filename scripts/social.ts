/** Renders the repository's social preview (1280x640) from the gallery cards. Run with `bun run social`. */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { Resvg } from "@resvg/resvg-js";

const root = join(import.meta.dir, "..");
const fontFiles = ["Inter-Regular.ttf", "Inter-Medium.ttf", "Inter-SemiBold.ttf", "JetBrainsMono-Regular.ttf", "JetBrainsMono-Medium.ttf"].map((f) => join(root, "fonts", f));
const font = { fontFiles, loadSystemFonts: false, defaultFontFamily: "Inter" };

const W = 1280;
const H = 640;
const ACCENT = "#6aaeff";
const TEXT = "#e8edf5";
const MUTED = "#8995aa";

/** Rasterizes a gallery card so cards can be layered without their ids colliding. */
function card(name: string, width: number): { href: string; h: number } {
  const svg = readFileSync(join(root, "docs", "gallery", `${name}.svg`), "utf8");
  const [, w, h] = svg.match(/width="(\d+)" height="(\d+)"/)!.map(Number) as [number, number, number];
  const png = new Resvg(svg, { fitTo: { mode: "width", value: width * 2 }, font }).render().asPng();
  return { href: `data:image/png;base64,${Buffer.from(png).toString("base64")}`, h: (h / w) * width };
}

const CW = 600;
const cx = W - CW - 56;
const header = card("instrument-header-portrait-dark", CW);
const project = card("instrument-project-orbit-dark", CW);
const contributions = card("instrument-contributions-dark", CW);
const y1 = 52;
const y2 = y1 + header.h + 14;
const y3 = y2 + project.h + 14;

const mono = "JetBrains Mono";
const features = ["Numbers fetched from GitHub, crates.io and npm", "Awards only with a public evidence link", "Runs in your repo as a GitHub Action"];

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<defs>
  <radialGradient id="glow" cx="0.78" cy="0.15" r="0.75"><stop offset="0" stop-color="#0f1b2e"/><stop offset="1" stop-color="#06080c"/></radialGradient>
  <pattern id="dots" width="24" height="24" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="1" fill="#ffffff" fill-opacity=".045"/></pattern>
  <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1"><stop offset="0.55" stop-color="#06080c" stop-opacity="0"/><stop offset="1" stop-color="#06080c" stop-opacity="1"/></linearGradient>
</defs>
<rect width="${W}" height="${H}" fill="url(#glow)"/>
<rect width="${W}" height="${H}" fill="url(#dots)"/>

<image href="${contributions.href}" x="${cx}" y="${y3}" width="${CW}" height="${contributions.h}" opacity=".85"/>
<image href="${project.href}" x="${cx}" y="${y2}" width="${CW}" height="${project.h}"/>
<image href="${header.href}" x="${cx}" y="${y1}" width="${CW}" height="${header.h}"/>
<rect x="${cx - 20}" y="${H - 260}" width="${CW + 40}" height="260" fill="url(#fade)"/>

<g font-family="Inter">
  <circle cx="74" cy="118" r="4" fill="${ACCENT}"/>
  <text x="88" y="123" font-family="${mono}" font-size="14" letter-spacing="2.4" fill="${ACCENT}">VERIFIED IMPACT CARDS</text>
  <text x="68" y="214" font-size="86" font-weight="600" letter-spacing="-3" fill="${TEXT}">Touchmark</text>
  <text x="70" y="270" font-size="27" fill="${MUTED}">Profile cards where every</text>
  <text x="70" y="306" font-size="27" fill="${MUTED}">number links to its source.</text>
  ${features
    .map(
      (f, i) =>
        `<path d="M70 ${376 + i * 36}l5 5 9-10" fill="none" stroke="${ACCENT}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>` +
        `<text x="98" y="${381 + i * 36}" font-size="17" fill="${TEXT}" fill-opacity=".86">${f}</text>`,
    )
    .join("\n  ")}
  <rect x="68" y="512" width="402" height="52" rx="10" fill="#0a0d13" stroke="#1c2230"/>
  <text x="90" y="544" font-family="${mono}" font-size="17" fill="${MUTED}">uses: <tspan fill="${TEXT}">salazarsebas/touchmark@v1</tspan></text>
</g>
</svg>`;

const png = new Resvg(svg, { fitTo: { mode: "original" }, font }).render().asPng();
writeFileSync(join(root, "docs", "social-preview.png"), png);
console.log(`wrote docs/social-preview.png (${(png.length / 1024).toFixed(0)} KB)`);
