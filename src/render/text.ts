import type { FaceId, FontBook } from "./fonts";
import { measureSpaced } from "./svg";

const ELLIPSIS = "…";

/** Returns `text` unchanged when it fits, otherwise the longest prefix that fits followed by an ellipsis. */
export function fitText(book: FontBook, face: FaceId, size: number, text: string, maxWidth: number, spacing = 0): string {
  const width = (s: string) => measureSpaced(book, face, size, s, spacing);
  if (width(text) <= maxWidth) return text;
  const chars = [...text];
  let lo = 0;
  let hi = chars.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    const candidate = chars.slice(0, mid).join("").trimEnd() + ELLIPSIS;
    if (width(candidate) <= maxWidth) lo = mid;
    else hi = mid - 1;
  }
  return lo === 0 ? ELLIPSIS : chars.slice(0, lo).join("").trimEnd() + ELLIPSIS;
}

/** Greedy word wrap into at most `maxLines`; the last line is ellipsized when text remains. */
export function wrapText(book: FontBook, face: FaceId, size: number, text: string, maxWidth: number, maxLines: number): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";
  let i = 0;
  while (i < words.length && lines.length < maxLines) {
    const word = words[i]!;
    const candidate = current ? `${current} ${word}` : word;
    if (book.measure(face, size, candidate) <= maxWidth) {
      current = candidate;
      i++;
      continue;
    }
    if (!current) {
      // A single word wider than the line: hard-break it.
      const piece = fitText(book, face, size, word, maxWidth).replace(/…$/, "");
      const head = piece.length > 0 ? piece : [...word][0]!;
      lines.push(head);
      words[i] = word.slice(head.length);
      if (!words[i]) i++;
      continue;
    }
    lines.push(current);
    current = "";
  }
  if (current && lines.length < maxLines) lines.push(current);
  if (i < words.length) {
    const rest = [lines.pop() ?? "", ...words.slice(i)].join(" ");
    lines.push(fitText(book, face, size, rest, maxWidth));
  }
  return lines;
}

/**
 * Like wrapText, but with lines of similar length: it finds the narrowest width that still needs the same
 * number of lines, so a paragraph never ends on a lone word.
 */
export function balanceText(book: FontBook, face: FaceId, size: number, text: string, width: number, maxLines: number): string[] {
  const lines = wrapText(book, face, size, text, width, maxLines);
  if (lines.length < 2 || lines.at(-1)!.endsWith("…")) return lines;
  let lo = width * 0.5;
  let hi = width;
  for (let i = 0; i < 14; i++) {
    const mid = (lo + hi) / 2;
    const trial = wrapText(book, face, size, text, mid, maxLines);
    if (trial.length === lines.length && !trial.at(-1)!.endsWith("…")) hi = mid;
    else lo = mid;
  }
  return wrapText(book, face, size, text, hi, maxLines);
}
