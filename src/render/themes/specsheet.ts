import type { FontBook } from "../fonts";
import { esc, measureSpaced, n, text } from "../svg";
import { fitText } from "../text";
import type { Theme } from "./types";

export function specsheet(book: FontBook): Theme {
  const theme: Theme = {
    name: "specsheet",
    label: { face: "mono-400", size: 10, spacing: 1, caps: true },
    meta: { face: "mono-400", size: 11, spacing: 0, caps: false },
    role: { face: "mono-400", size: 11, spacing: 1.2, caps: true, accent: true },
    monochrome: false,
    book,
    padding: 26,
    metricHeight: 74,
    footerHeight: 32,
    frame({ width, height, t, body, title, desc, footer, style }) {
      const fy = height - 14;
      return (
        `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="tm-title tm-desc">` +
        `<title id="tm-title">${esc(title)}</title><desc id="tm-desc">${esc(desc)}</desc>` +
        `<style>/*TM_FONTS*/${style ?? ""}</style>` +
        `<defs><pattern id="tm-dots" width="14" height="14" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".9" fill="${t.bgGlow}"/></pattern></defs>` +
        `<rect x=".5" y=".5" width="${width - 1}" height="${height - 1}" rx="14" fill="${t.bg}" stroke="${t.border}"/>` +
        `<rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="13.5" fill="url(#tm-dots)"/>` +
        body +
        `<path d="M${theme.padding},${fy - 3.5} l4,-4 l4,4 l-4,4z" fill="${t.accent}"/>` +
        text(book, "mono-400", 9.5, theme.padding + 14, fy, t.muted, fitText(book, "mono-400", 9.5, footer.left, width - theme.padding * 2 - 14 - measureSpaced(book, "mono-400", 9.5, footer.right, 0.4) - 24, 0.4), { spacing: 0.4 }) +
        text(book, "mono-400", 9.5, width - theme.padding, fy, t.muted, footer.right, { spacing: 0.4, anchor: "end" }) +
        `</svg>`
      );
    },
    eyebrow({ x, y, t, text: label, verified, evidence, right, maxWidth }) {
      const tag = verified ? "VERIFIED" : evidence ? "EVIDENCE" : "";
      const w = tag ? measureSpaced(book, "mono-500", 9.5, tag, 1.2) + 16 : 0;
      const room = Math.min(maxWidth ?? Infinity, right !== undefined ? right - x - (w ? w + 24 : 0) : Infinity);
      let out = text(book, "mono-500", 10.5, x, y, t.accent, fitText(book, "mono-500", 10.5, `REF · ${label.toUpperCase()}`, room, 1.4), { spacing: 1.4 });
      if (tag && right !== undefined) {
        out +=
          `<rect x="${n(right - w)}" y="${n(y - 13)}" width="${n(w)}" height="18" rx="9" fill="${t.accentSoft}" stroke="${t.accent}" stroke-opacity=".45"/>` +
          text(book, "mono-500", 9.5, right - w / 2, y - 0.5, t.accent, tag, { spacing: 1.2, anchor: "middle" });
      }
      return out;
    },
    metric({ x, y, w, t, label, value, delta }) {
      return (
        `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${theme.metricHeight - 6}" rx="10" fill="${t.surface}" stroke="${t.border}"/>` +
        text(book, "mono-400", 9.5, x + 14, y + 22, t.muted, fitText(book, "mono-400", 9.5, label.toUpperCase(), w - 28, 1), { spacing: 1 }) +
        text(book, "sans-600", 24, x + 14, y + 50, t.text, value, { spacing: -0.4, cls: "tm-num" }) +
        (delta && book.measure("sans-600", 24, value) + book.measure("mono-400", 9.5, delta) + 16 <= w - 28
          ? text(book, "mono-400", 9.5, x + w - 14, y + 49, delta.startsWith("▼") ? t.muted : t.positive, delta, { anchor: "end" })
          : "")
      );
    },
    chip({ x, y, t, text: label }) {
      const w = book.measure("mono-400", 10, label) + 14;
      return {
        width: w,
        svg: `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="20" rx="4" fill="${t.surface}" stroke="${t.border}"/>` + text(book, "mono-400", 10, x + 7, y + 13.5, t.muted, label),
      };
    },
    divider({ x1, x2, y, t }) {
      return `<line x1="${n(x1)}" y1="${n(y)}" x2="${n(x2)}" y2="${n(y)}" stroke="${t.border}"/>`;
    },
    panel({ x, y, w, h, t }) {
      return `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" rx="10" fill="${t.surface}" stroke="${t.border}"/>`;
    },
  };
  return theme;
}
