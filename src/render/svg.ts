import { type FaceId, type FontBook, faceFamily, faceWeight } from "./fonts";

export function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export function n(v: number): string {
  return Number.isInteger(v) ? String(v) : v.toFixed(2).replace(/\.?0+$/, "");
}

const FALLBACK = { sans: "Inter,-apple-system,'Segoe UI',Helvetica,Arial,sans-serif", mono: "'JetBrains Mono','SF Mono',Menlo,Consolas,monospace" };

export interface TextOptions {
  anchor?: "start" | "middle" | "end";
  spacing?: number; // letter-spacing in px
  opacity?: number;
  cls?: string;
}

/** Width of text including letter-spacing. */
export function measureSpaced(book: FontBook, face: FaceId, size: number, text: string, spacing = 0): number {
  return book.measure(face, size, text) + spacing * Math.max(0, [...text].length - 1);
}

/** Emits a <text> element and records its glyphs for font subsetting. */
export function text(book: FontBook, face: FaceId, size: number, x: number, y: number, fill: string, content: string, o: TextOptions = {}): string {
  book.record(face, content);
  const family = `${faceFamily(face)},${face.startsWith("mono") ? FALLBACK.mono : FALLBACK.sans}`;
  const attrs = [
    `x="${n(x)}"`,
    `y="${n(y)}"`,
    `font-family="${family}"`,
    `font-size="${n(size)}"`,
    `font-weight="${faceWeight(face)}"`,
    `fill="${fill}"`,
    o.anchor && o.anchor !== "start" ? `text-anchor="${o.anchor}"` : "",
    o.spacing ? `letter-spacing="${n(o.spacing)}"` : "",
    o.opacity !== undefined ? `fill-opacity="${n(o.opacity)}"` : "",
    o.cls ? `class="${o.cls}"` : "",
  ].filter(Boolean);
  return `<text ${attrs.join(" ")}>${esc(content)}</text>`;
}
