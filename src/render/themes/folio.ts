import type { FontBook } from "../fonts";
import { esc, measureSpaced, n, text } from "../svg";
import { fitText } from "../text";
import type { Theme } from "./types";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "SNAPSHOT 2026-12-03 UTC" becomes "Updated Dec 3, 2026"; "SRC a · b" becomes "Source · a · b". */
function footerText(s: string): string {
  const snap = s.match(/^SNAPSHOT (\d{4})-(\d{2})-(\d{2})/);
  if (snap) return `Updated ${MONTHS[Number(snap[2]) - 1]} ${Number(snap[3])}, ${snap[1]}`;
  return s.replace(/^SRC /, "Source · ");
}

/**
 * Folio: a quiet, monochrome editorial theme. Sentence-case Inter labels instead of tracked mono caps,
 * hairline rules, generous spacing, and ink that is white on dark and near-black on light.
 */
export function folio(book: FontBook): Theme {
  const theme: Theme = {
    name: "folio",
    book,
    padding: 36,
    metricHeight: 78,
    footerHeight: 58,
    label: { face: "sans-500", size: 12.5, spacing: 0, caps: false },
    meta: { face: "sans-400", size: 13, spacing: 0, caps: false },
    role: { face: "sans-500", size: 14.5, spacing: 0, caps: false, accent: false },
    monochrome: true,
    frame({ width, height, t, body, title, desc, footer, style }) {
      const r = 18;
      const fy = height - 20;
      const right = footerText(footer.right);
      const rightW = measureSpaced(book, "sans-400", 11.5, right, 0);
      return (
        `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="tm-title tm-desc">` +
        `<title id="tm-title">${esc(title)}</title><desc id="tm-desc">${esc(desc)}</desc>` +
        `<style>/*TM_FONTS*/${style ?? ""}</style>` +
        `<defs><linearGradient id="tm-glow" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${t.bgGlow}"/><stop offset=".55" stop-color="${t.bg}"/></linearGradient>` +
        `<clipPath id="tm-clip"><rect width="${width}" height="${height}" rx="${r}"/></clipPath></defs>` +
        `<g clip-path="url(#tm-clip)"><rect width="${width}" height="${height}" fill="url(#tm-glow)"/>` +
        `<line x1="${r}" y1="0.5" x2="${width - r}" y2="0.5" stroke="${t.text}" stroke-opacity=".07"/></g>` +
        `<rect x=".5" y=".5" width="${width - 1}" height="${height - 1}" rx="${r}" fill="none" stroke="${t.border}"/>` +
        body +
        `<line x1="${theme.padding}" y1="${n(fy - 22)}" x2="${width - theme.padding}" y2="${n(fy - 22)}" stroke="${t.border}"/>` +
        text(book, "sans-400", 11.5, theme.padding, fy, t.muted, fitText(book, "sans-400", 11.5, footerText(footer.left), width - theme.padding * 2 - rightW - 24)) +
        text(book, "sans-400", 11.5, width - theme.padding, fy, t.muted, right, { anchor: "end" }) +
        `</svg>`
      );
    },
    eyebrow({ x, y, t, text: label, verified, evidence, right, maxWidth }) {
      const tag = verified ? "Verified" : evidence ? "Evidence" : "";
      const tagW = tag && right !== undefined ? measureSpaced(book, "sans-500", 12.5, tag, 0) + 20 : 0;
      const room = Math.min(maxWidth ?? Infinity, right !== undefined ? right - x - (tagW ? tagW + 32 : 0) : Infinity);
      let out = text(book, "sans-500", 12.5, x, y, t.muted, fitText(book, "sans-500", 12.5, label, room));
      if (tag && right !== undefined) {
        const cx = right - tagW + 6;
        const cy = y - 4.2;
        out += verified
          ? `<circle cx="${n(cx)}" cy="${n(cy)}" r="6.5" fill="${t.text}"/><path d="M${n(cx - 3)},${n(cy + 0.2)} l2.1,2.1 l3.9,-4.2" fill="none" stroke="${t.bg}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>`
          : `<circle cx="${n(cx)}" cy="${n(cy)}" r="5.8" fill="none" stroke="${t.muted}" stroke-width="1.3"/><circle cx="${n(cx)}" cy="${n(cy)}" r="1.8" fill="${t.muted}"/>`;
        out += text(book, "sans-500", 12.5, right, y, verified ? t.text : t.muted, tag, { anchor: "end" });
      }
      return out;
    },
    metric({ x, y, w, t, label, value, delta, first }) {
      const ix = first ? x : x + 22;
      return (
        (first ? "" : `<line x1="${n(x)}" y1="${n(y + 6)}" x2="${n(x)}" y2="${n(y + theme.metricHeight - 10)}" stroke="${t.border}"/>`) +
        text(book, "sans-500", 12.5, ix, y + 22, t.muted, fitText(book, "sans-500", 12.5, label, w - (ix - x) - 12)) +
        text(book, "sans-600", 31, ix, y + 58, t.text, value, { spacing: -1, cls: "tm-num" }) +
        (delta ? text(book, "sans-500", 11.5, ix, y + 75, t.muted, delta, { cls: "tm-num" }) : "")
      );
    },
    chip({ x, y, t, text: label }) {
      const w = book.measure("sans-500", 11.5, label) + 20;
      return {
        width: w,
        svg: `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="22" rx="11" fill="none" stroke="${t.border}"/>` + text(book, "sans-500", 11.5, x + 10, y + 15, t.muted, label),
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
