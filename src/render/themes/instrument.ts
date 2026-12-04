import type { FontBook } from "../fonts";
import { esc, measureSpaced, n, text } from "../svg";
import { fitText } from "../text";
import type { Theme } from "./types";

const LABEL = 10;
const LABEL_SPACING = 1.1;

export function instrument(book: FontBook): Theme {
  const theme: Theme = {
    name: "instrument",
    label: { face: "mono-400", size: 10, spacing: 1, caps: true },
    meta: { face: "mono-400", size: 11, spacing: 0, caps: false },
    role: { face: "mono-400", size: 11, spacing: 1.2, caps: true, accent: true },
    monochrome: false,
    book,
    padding: 30,
    metricHeight: 70,
    footerHeight: 34,
    frame({ width, height, t, body, title, desc, footer, style }) {
      const r = 10;
      const tick = (x: number, y: number, dx: number, dy: number) =>
        `<path d="M${n(x)},${n(y + dy * 8)} L${n(x)},${n(y)} L${n(x + dx * 8)},${n(y)}" fill="none" stroke="${t.faint}" stroke-width="1"/>`;
      const fy = height - 16;
      return (
        `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="tm-title tm-desc">` +
        `<title id="tm-title">${esc(title)}</title><desc id="tm-desc">${esc(desc)}</desc>` +
        `<style>/*TM_FONTS*/${style ?? ""}</style>` +
        `<defs><radialGradient id="tm-glow" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(0 0) scale(${n(width * 0.9)} ${n(height * 1.6)})"><stop offset="0" stop-color="${t.bgGlow}"/><stop offset="1" stop-color="${t.bg}"/></radialGradient>` +
        `<clipPath id="tm-clip"><rect width="${width}" height="${height}" rx="${r}"/></clipPath></defs>` +
        `<g clip-path="url(#tm-clip)"><rect width="${width}" height="${height}" fill="${t.bg}"/><rect width="${width}" height="${height}" fill="url(#tm-glow)"/>` +
        `<line x1="${r}" y1="0.5" x2="${width - r}" y2="0.5" stroke="${t.text}" stroke-opacity=".06"/></g>` +
        `<rect x=".5" y=".5" width="${width - 1}" height="${height - 1}" rx="${r}" fill="none" stroke="${t.border}"/>` +
        tick(10, 10, 1, 1) + tick(width - 10, 10, -1, 1) + tick(10, height - 10, 1, -1) + tick(width - 10, height - 10, -1, -1) +
        body +
        text(book, "mono-400", 9.5, theme.padding, fy, t.muted, fitText(book, "mono-400", 9.5, footer.left, width - theme.padding * 2 - measureSpaced(book, "mono-400", 9.5, footer.right, 0.4) - 24, 0.4), { spacing: 0.4 }) +
        text(book, "mono-400", 9.5, width - theme.padding, fy, t.muted, footer.right, { spacing: 0.4, anchor: "end" }) +
        `</svg>`
      );
    },
    eyebrow({ x, y, t, text: label, verified, evidence, right, maxWidth }) {
      const tag = verified ? "VERIFIED SOURCE" : evidence ? "EVIDENCE" : "";
      const tagW = tag && right !== undefined ? measureSpaced(book, "mono-400", LABEL + 0.5, tag, LABEL_SPACING) : 0;
      const room = Math.min(maxWidth ?? Infinity, right !== undefined ? right - x - (tagW ? tagW + 40 : 0) : Infinity);
      let out = text(book, "mono-400", LABEL + 0.5, x, y, t.muted, fitText(book, "mono-400", LABEL + 0.5, label.toUpperCase(), room, LABEL_SPACING), { spacing: LABEL_SPACING });
      if (tag && right !== undefined) {
        out +=
          `<circle cx="${n(right - tagW - 10)}" cy="${n(y - 3.5)}" r="5" fill="${t.accent}" fill-opacity=".18" class="tm-pulse"/>` +
          `<circle cx="${n(right - tagW - 10)}" cy="${n(y - 3.5)}" r="2.6" fill="${t.accent}"/>` +
          text(book, "mono-400", LABEL + 0.5, right, y, t.accent, tag, { spacing: LABEL_SPACING, anchor: "end" });
      }
      return out;
    },
    metric({ x, y, w, t, label, value, delta, first }) {
      const ix = first ? x : x + 18;
      return (
        (first ? "" : `<line x1="${n(x)}" y1="${n(y)}" x2="${n(x)}" y2="${n(y + theme.metricHeight - 8)}" stroke="${t.border}"/>`) +
        text(book, "mono-400", LABEL, ix, y + 16, t.muted, fitText(book, "mono-400", LABEL, label.toUpperCase(), w - (ix - x) - 12, 1), { spacing: 1 }) +
        text(book, "sans-500", 27, ix, y + 48, t.text, value, { spacing: -0.5, cls: "tm-num" }) +
        (delta ? text(book, "mono-400", 10, ix, y + 64, delta.startsWith("▼") ? t.muted : t.positive, delta) : "")
      );
    },
    chip({ x, y, t, text: label }) {
      const w = book.measure("mono-400", 10, label) + 16;
      return {
        width: w,
        svg: `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="20" rx="4" fill="none" stroke="${t.border}"/>` + text(book, "mono-400", 10, x + 8, y + 13.5, t.muted, label),
      };
    },
    divider({ x1, x2, y, t }) {
      return `<line x1="${n(x1)}" y1="${n(y)}" x2="${n(x2)}" y2="${n(y)}" stroke="${t.border}"/>`;
    },
    panel() {
      return "";
    },
  };
  return theme;
}
