import { CELL_ASPECT } from "../data/portrait";
import type { FontBook } from "./fonts";
import { faceFamily } from "./fonts";
import type { Tokens } from "./palette";
import { esc, n } from "./svg";

/** JetBrains Mono advance width in em. */
const ADVANCE = 0.6;
const ROW_DELAY = 0.045;

export interface PortraitBox {
  svg: string;
  width: number;
  height: number;
  /** CSS for the reveal animation; empty when animations are off. */
  style: string;
}

export function portraitSize(rows: string[], width: number): { size: number; lineHeight: number; height: number } {
  const cols = Math.max(1, ...rows.map((r) => r.length));
  const size = width / (cols * ADVANCE);
  const lineHeight = (size * ADVANCE) / CELL_ASPECT;
  return { size, lineHeight, height: rows.length * lineHeight };
}

/**
 * Draws ASCII rows at (x, y) scaled to `width`, in a single ink (the theme's text color), so tone comes only
 * from the calibrated glyph ramp. With animations, rows are typed in from the top behind a scan line.
 */
export function drawPortrait(book: FontBook, t: Tokens, rows: string[], x: number, y: number, width: number, animations: boolean): PortraitBox {
  const { size, lineHeight, height } = portraitSize(rows, width);
  const charW = size * ADVANCE;
  book.record("mono-400", rows.join(""));
  let svg = `<g font-family="${faceFamily("mono-400")},'JetBrains Mono',Menlo,Consolas,monospace" font-size="${n(r2(size))}" font-weight="400" fill="${t.text}" style="font-variant-ligatures:none;font-feature-settings:'liga' 0,'calt' 0">`;
  rows.forEach((row, i) => {
    const runs = row.match(/ +|[^ ]+/g) ?? [];
    let col = 0;
    let line = "";
    for (const run of runs) {
      if (run[0] !== " ") line += `<tspan x="${n(r2(x + col * charW))}">${esc(run)}</tspan>`;
      col += run.length;
    }
    if (!line) return;
    const anim = animations ? ` class="tm-pr" style="animation-delay:${(i * ROW_DELAY).toFixed(3)}s"` : "";
    svg += `<text y="${n(r2(y + (i + 0.78) * lineHeight))}"${anim}>${line}</text>`;
  });
  svg += `</g>`;

  let style = "";
  if (animations) {
    const total = rows.length * ROW_DELAY;
    svg += `<rect class="tm-scan" x="${n(r2(x - 4))}" y="${n(r2(y))}" width="${n(r2(width + 8))}" height="1.5" fill="${t.text}" opacity="0"/>`;
    style =
      `@keyframes tm-pr{from{opacity:0}to{opacity:1}}` +
      `@keyframes tm-scan{0%{opacity:.9;transform:translateY(0)}92%{opacity:.9}100%{opacity:0;transform:translateY(${n(r2(height))}px)}}` +
      `.tm-pr{animation:tm-pr .35s ease-out backwards}` +
      `.tm-scan{animation:tm-scan ${n(r2(total + 0.3))}s linear 1}` +
      `@media (prefers-reduced-motion: reduce){.tm-pr,.tm-scan{animation:none}}`;
  }
  return { svg, width, height, style };
}

const r2 = (v: number) => Math.round(v * 100) / 100;

/**
 * Draws a halftone portrait: one stroked path per dot size, each dot a zero-length segment with a round cap.
 * Odd rows are offset by half a cell, like a printed screen.
 */
export function drawHalftone(t: Tokens, rows: string[], x: number, y: number, width: number, levels: number, animations: boolean): PortraitBox {
  const cols = Math.max(1, ...rows.map((r) => r.length));
  const pitch = width / (cols + 0.5);
  const rowPitch = pitch * 0.9;
  const height = rows.length * rowPitch;
  const paths: string[][] = Array.from({ length: levels + 1 }, () => []);
  const last: ({ x: number; y: number } | null)[] = Array.from({ length: levels + 1 }, () => null);
  rows.forEach((row, r) => {
    const off = r % 2 ? pitch / 2 : 0;
    for (let c = 0; c < row.length; c++) {
      const k = Number(row[c]);
      if (!k) continue;
      const px = r2(x + off + (c + 0.5) * pitch);
      const py = r2(y + (r + 0.5) * rowPitch);
      const prev = last[k];
      paths[k]!.push(prev ? `m${n(r2(px - prev.x))} ${n(r2(py - prev.y))}h0` : `M${n(px)} ${n(py)}h0`);
      last[k] = { x: px, y: py };
    }
  });
  let svg = `<g fill="none" stroke="${t.text}" stroke-linecap="round"${animations ? ` class="tm-ht"` : ""}>`;
  for (let k = 1; k <= levels; k++) {
    if (!paths[k]!.length) continue;
    // Dot area grows linearly with the level, so diameter grows with its square root.
    const d = r2(pitch * 1.08 * Math.sqrt(k / levels));
    svg += `<path stroke-width="${n(d)}" d="${paths[k]!.join("")}"/>`;
  }
  svg += `</g>`;
  let style = "";
  if (animations) {
    svg += `<rect class="tm-scan" x="${n(r2(x - 4))}" y="${n(r2(y))}" width="${n(r2(width + 8))}" height="1.5" fill="${t.text}" opacity="0"/>`;
    style =
      `@keyframes tm-ht{from{opacity:0}to{opacity:1}}` +
      `@keyframes tm-scan{0%{opacity:.9;transform:translateY(0)}92%{opacity:.9}100%{opacity:0;transform:translateY(${n(r2(height))}px)}}` +
      `.tm-ht{animation:tm-ht 1.4s ease-out backwards}.tm-scan{animation:tm-scan 1.4s ease-in-out 1}` +
      `@media (prefers-reduced-motion: reduce){.tm-ht,.tm-scan{animation:none}}`;
  }
  return { svg, width, height, style };
}
