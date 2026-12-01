import { formatMonth } from "../../model/format";
import type { AchievementView } from "../../model/models";
import { n, text } from "../svg";
import { fitText } from "../text";
import type { RenderContext } from "./context";

export function achievementRows(list: AchievementView[], ctx: RenderContext, x: number, y: number, w: number): { svg: string; height: number } {
  const { t, book, theme } = ctx;
  let svg = "";
  const row = 38;
  list.forEach((a, i) => {
    const ry = y + i * row;
    if (i > 0) svg += theme.divider({ x1: x, x2: x + w, y: ry - 14, t });
    svg += text(book, "mono-400", 10, x, ry + 8, t.muted, formatMonth(a.date), { spacing: 1 });
    const issuer = fitText(book, "sans-400", 12.5, a.issuer, w * 0.4);
    const issuerW = book.measure("sans-400", 12.5, issuer);
    svg += text(book, "sans-500", 14, x + 86, ry + 9, t.text, fitText(book, "sans-500", 14, a.title, w - 86 - issuerW - 40));
    svg += text(book, "sans-400", 12.5, x + w, ry + 9, t.muted, issuer, { anchor: "end" });
    if (a.verified) {
      const cx = x + w - issuerW - 14;
      svg += `<circle class="tm-check" cx="${n(cx)}" cy="${n(ry + 4.5)}" r="6" fill="${t.accent}" fill-opacity=".16"/><path d="M${n(cx - 2.8)},${n(ry + 4.6)} l2,2 l3.8,-4" fill="none" stroke="${t.accent}" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>`;
    }
  });
  return { svg, height: list.length * row };
}

