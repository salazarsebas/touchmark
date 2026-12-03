import type { ComponentModel, FocusData, NotableData } from "../../model/models";
import { measureSpaced, n, text } from "../svg";
import { fitText } from "../text";
import { finish, intro } from "./sections";
import { isSheet, type RenderContext, SHEET_GAP, SHEET_INSET, WIDTH } from "./context";

/** Where the last 90 days of public work went, by repository. */
export function renderFocus(m: ComponentModel, ctx: RenderContext): string {
  const d = m.data as FocusData;
  const { theme, t, book } = ctx;
  const sheet = isSheet(ctx);
  const lead = d.repos[0];
  const head = intro(ctx, {
    eyebrow: `Focus · Last ${d.days} days`,
    headline: lead ? `${d.total} contributions, ${lead.label} of them in ${lead.name.split("/")[1]}` : `${d.total} contributions`,
    verified: true,
  });
  let body = head.svg;
  let y = head.y + (sheet ? SHEET_GAP : 10);
  const x = sheet ? SHEET_INSET + 20 : head.x;
  const w = WIDTH - x * 2;
  const top = y;
  if (sheet) y += 22;
  const op = (i: number) => Math.max(0.22, 1 - i * 0.17);
  let bx = x;
  body += `<clipPath id="tm-fbar"><rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="10" rx="5"/></clipPath><g clip-path="url(#tm-fbar)">`;
  d.repos.forEach((r, i) => {
    const lw = r.share * w;
    body += `<rect x="${n(bx)}" y="${n(y)}" width="${n(Math.max(0, lw - 2))}" height="10" fill="${t.accent}" fill-opacity="${n(op(i))}"/>`;
    bx += lw;
  });
  body += `</g>`;
  y += 34;
  const shareW = measureSpaced(book, "mono-400", 11, "100%", 0) + 6;
  const countW = 90;
  d.repos.forEach((r, i) => {
    const cy = y + i * 26;
    if (i > 0) body += theme.divider({ x1: x, x2: x + w, y: cy - 17, t });
    body += `<rect x="${n(x)}" y="${n(cy - 8)}" width="8" height="8" rx="2" fill="${t.accent}" fill-opacity="${n(op(i))}"/>`;
    body += text(book, "sans-500", 13, x + 18, cy, t.text, fitText(book, "sans-500", 13, r.name, w - 18 - countW - shareW - 20));
    body += text(book, "mono-400", 11, x + w - shareW - 14, cy, t.muted, `${r.count}`, { anchor: "end" });
    body += text(book, "mono-400", 11, x + w, cy, t.accent, r.label, { anchor: "end" });
  });
  y += (d.repos.length - 1) * 26 + 8;
  if (sheet) {
    body = theme.panel({ x: SHEET_INSET, y: top, w: WIDTH - SHEET_INSET * 2, h: y - top + 14, t }) + body;
    y += 18;
  }
  return finish(m, ctx, body, y, d.footer);
}

/** Pull requests the profile owner chose to highlight, with their size and state. */
export function renderNotable(m: ComponentModel, ctx: RenderContext): string {
  const d = m.data as NotableData;
  const { theme, t, book } = ctx;
  const sheet = isSheet(ctx);
  const head = intro(ctx, { eyebrow: "Notable pull requests", headline: "Pull requests worth reading", verified: true });
  let body = head.svg;
  let y = head.y + (sheet ? SHEET_GAP : 6);
  const x = sheet ? SHEET_INSET + 20 : head.x;
  const w = WIDTH - x * 2;
  const rowH = 54;
  const top = y;
  if (!sheet) body += theme.divider({ x1: x, x2: x + w, y, t });
  d.items.forEach((it, i) => {
    const ry = y + i * rowH;
    if (i > 0) body += theme.divider({ x1: x, x2: x + w, y: ry, t });
    const status = it.status.toUpperCase();
    const statusW = measureSpaced(book, "mono-400", 10, status, 0.8);
    const sizeW = book.measure("mono-400", 11, `${it.additions} ${it.deletions}`) + 8;
    const rightW = Math.max(statusW, sizeW);
    body += text(book, "mono-400", 10, x, ry + 20, t.muted, fitText(book, "mono-400", 10, it.repo.toUpperCase(), w - rightW - 30, 0.8), { spacing: 0.8 });
    body += text(book, "sans-500", 14, x, ry + 40, t.text, fitText(book, "sans-500", 14, it.title, w - rightW - 30));
    body += text(book, "mono-400", 10, x + w, ry + 20, it.merged ? t.positive : t.muted, status, { anchor: "end", spacing: 0.8 });
    const delW = book.measure("mono-400", 11, it.deletions);
    body += text(book, "mono-400", 11, x + w, ry + 40, t.muted, it.deletions, { anchor: "end" });
    body += text(book, "mono-400", 11, x + w - delW - 8, ry + 40, t.positive, it.additions, { anchor: "end" });
  });
  y += d.items.length * rowH;
  if (sheet) {
    body = theme.panel({ x: SHEET_INSET, y: top, w: WIDTH - SHEET_INSET * 2, h: y - top + 10, t }) + body;
    y += 14;
  }
  return finish(m, ctx, body, y, d.footer);
}
