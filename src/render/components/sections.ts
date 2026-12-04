import type { AchievementsData, ComponentModel, FootprintData, MaintainerData, StackData } from "../../model/models";
import { formatNumber } from "../../model/format";
import { esc, n, text } from "../svg";
import { fitText } from "../text";
import { isSheet, label, meta, type RenderContext, SHEET_GAP, SHEET_INSET, snapshotLabel, styledWidth, WIDTH } from "./context";
import { achievementRows } from "./rows";

interface Intro {
  eyebrow: string;
  headline: string;
  verified?: boolean;
  evidence?: boolean;
}

/** Shared intro block (eyebrow + headline). Returns the svg and the y where content can start. */
export function intro(ctx: RenderContext, o: Intro, panelHeightAfter = 0): { svg: string; y: number; x: number; w: number } {
  const { theme, t, book } = ctx;
  const sheet = isSheet(ctx);
  const x = sheet ? SHEET_INSET + 20 : theme.padding;
  const w = WIDTH - x * 2;
  let y = sheet ? SHEET_INSET + 30 : 40;
  let svg = theme.eyebrow({ x, y, t, text: o.eyebrow, verified: !!o.verified, evidence: !!o.evidence, right: WIDTH - x });
  y += 36;
  svg += text(book, "sans-600", 21, x, y, t.text, fitText(book, "sans-600", 21, o.headline, w), { spacing: -0.4 });
  y += 22;
  if (sheet) svg = theme.panel({ x: SHEET_INSET, y: SHEET_INSET, w: WIDTH - SHEET_INSET * 2, h: y - SHEET_INSET + panelHeightAfter, t }) + svg;
  return { svg, y, x, w };
}

export function finish(m: ComponentModel, ctx: RenderContext, body: string, bottom: number, footer: string): string {
  const { theme, t } = ctx;
  return theme.frame({ width: WIDTH, height: Math.ceil(bottom + theme.footerHeight), t, body, title: m.title, desc: m.alt, footer: { left: footer, right: snapshotLabel(ctx) } });
}

export function renderMaintainer(m: ComponentModel, ctx: RenderContext): string {
  const d = m.data as MaintainerData;
  const { theme, t } = ctx;
  const sheet = isSheet(ctx);
  const head = intro(ctx, { eyebrow: "Maintainer · Technical leadership", headline: `Maintaining projects built by ${formatNumber(d.people)} contributors`, verified: true });
  let body = head.svg;
  let y = head.y + 8;

  if (sheet) {
    y = head.y + SHEET_GAP + 8;
    const w = (WIDTH - SHEET_INSET * 2 - SHEET_GAP * 3) / 4;
    d.metrics.forEach((mv, i) => {
      body += theme.metric({ x: SHEET_INSET + i * (w + SHEET_GAP), y, w, t, label: mv.label, value: mv.value, ...(mv.delta ? { delta: mv.delta } : {}) });
    });
    y += theme.metricHeight;
  } else {
    body += theme.divider({ x1: head.x, x2: WIDTH - head.x, y, t });
    y += 4;
    const w = (WIDTH - head.x * 2) / 4;
    d.metrics.forEach((mv, i) => {
      body += theme.metric({ x: head.x + i * w, y, w, t, label: mv.label, value: mv.value, first: i === 0, ...(mv.delta ? { delta: mv.delta } : {}) });
    });
    y += theme.metricHeight + 6;
  }

  const total = d.repos.reduce((a, r) => a + r.contributors, 0) || 1;
  const px = sheet ? SHEET_INSET + 20 : head.x;
  const pw = WIDTH - px * 2;
  const blockTop = y;
  y += sheet ? 26 : 12;
  body += label(ctx, px, y, t.muted, "Contributors by repository");
  y += 12;
  let bx = px;
  const shown = d.repos.slice(0, 6);
  const ops = shown.map((_, i) => Math.max(0.28, 1 - i * 0.18));
  shown.forEach((r, i) => {
    if (!r.contributors) return;
    const w = (r.contributors / total) * pw;
    body += `<rect x="${n(bx)}" y="${n(y)}" width="${n(Math.max(2, w - 2))}" height="8" rx="2" fill="${t.accent}" fill-opacity="${n(ops[i]!)}"/>`;
    bx += w;
  });
  y += 30;
  // Every maintained repository is listed, including ones nobody else has committed to yet ("solo").
  const cols = Math.min(3, Math.max(1, shown.length));
  const colW = pw / cols;
  const withTime = shown.some((r) => r.mergeTime);
  const rowH = withTime ? 38 : 22;
  shown.forEach((r, i) => {
    const cx = px + (i % cols) * colW;
    const cy = y + Math.floor(i / cols) * rowH;
    const solo = r.contributors === 0;
    body += `<rect x="${n(cx)}" y="${n(cy - 8)}" width="8" height="8" rx="2" fill="${solo ? t.faint : t.accent}" fill-opacity="${n(solo ? 1 : ops[i]!)}"/>`;
    const count = solo ? "solo" : formatNumber(r.contributors);
    const countW = styledWidth(ctx, ctx.theme.meta, count);
    const right = cx + colW - (i % cols === cols - 1 ? 0 : 24);
    body += meta(ctx, cx + 16, cy, t.text, r.name, { max: right - cx - 16 - countW - 14 });
    body += meta(ctx, right, cy, t.muted, count, { anchor: "end" });
    if (r.mergeTime) body += label(ctx, cx + 16, cy + 16, t.muted, `Median merge ${r.mergeTime} · 90d`);
  });
  y += Math.ceil(shown.length / cols) * rowH - 6;
  if (sheet) {
    
    body = theme.panel({ x: SHEET_INSET, y: blockTop + SHEET_GAP, w: WIDTH - SHEET_INSET * 2, h: y - blockTop + 8, t }).concat(body);
    y += 14;
  }
  return finish(m, ctx, body, y, d.footer);
}

function avatar(ctx: RenderContext, uri: string, name: string, cx: number, cy: number, id: string): string {
  const { t, book } = ctx;
  const r = 15;
  if (!uri) return `<circle cx="${n(cx)}" cy="${n(cy)}" r="${r}" fill="${t.accentSoft}" stroke="${t.border}"/>` + text(book, "sans-600", 13, cx, cy + 4.5, t.accent, name.charAt(0).toUpperCase(), { anchor: "middle" });
  return (
    `<clipPath id="${id}"><circle cx="${n(cx)}" cy="${n(cy)}" r="${r}"/></clipPath>` +
    `<image href="${esc(uri)}" x="${n(cx - r)}" y="${n(cy - r)}" width="${r * 2}" height="${r * 2}" clip-path="url(#${id})" preserveAspectRatio="xMidYMid slice"/>` +
    `<circle cx="${n(cx)}" cy="${n(cy)}" r="${r}" fill="none" stroke="${t.border}"/>`
  );
}

export function renderFootprint(m: ComponentModel, ctx: RenderContext): string {
  const d = m.data as FootprintData;
  const { theme, t, book } = ctx;
  const sheet = isSheet(ctx);
  const total = d.entries.length + d.more;
  const head = intro(ctx, { eyebrow: "Ecosystem footprint · Merged upstream", headline: `Merged work in ${total} external repositories`, verified: true });
  let body = head.svg;
  let y = head.y + (sheet ? SHEET_GAP : 8);
  const x0 = sheet ? SHEET_INSET : head.x;
  const fullW = WIDTH - x0 * 2;
  const gap = sheet ? SHEET_GAP : 24;
  const colW = (fullW - gap) / 2;
  const rowH = sheet ? 58 : 60;
  if (!sheet) body += theme.divider({ x1: head.x, x2: WIDTH - head.x, y, t });
  d.entries.forEach((e, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = x0 + col * (colW + gap);
    const top = y + row * (rowH + (sheet ? SHEET_GAP : 0));
    if (sheet) body += theme.panel({ x, y: top, w: colW, h: rowH, t });
    else if (row > 0) body += theme.divider({ x1: x, x2: x + colW, y: top, t });
    const ix = sheet ? x + 16 : x;
    body += avatar(ctx, e.avatar, e.fullName, ix + 15, top + rowH / 2, `tm-av${i}`);
    body += text(book, "sans-500", 14, ix + 42, top + rowH / 2 - 3, t.text, fitText(book, "sans-500", 14, e.fullName, colW - 60));
    body += meta(ctx, ix + 42, top + rowH / 2 + 14, t.muted, `${e.stars} stars · ${e.prs}`);
  });
  const rows = Math.ceil(d.entries.length / 2);
  y += rows * rowH + (sheet ? (rows - 1) * SHEET_GAP : 0);
  if (d.more > 0) {
    y += 24;
    body += meta(ctx, sheet ? SHEET_INSET + 20 : head.x, y, t.accent, `+ ${d.more} more repositories with merged PRs`);
    y += 4;
  }
  return finish(m, ctx, body, y + (sheet ? 4 : 0), d.footer);
}

export function renderAchievements(m: ComponentModel, ctx: RenderContext): string {
  const d = m.data as AchievementsData;
  const sheet = isSheet(ctx);
  const head = intro(ctx, { eyebrow: "Recognition · With evidence", headline: `${d.items.length} ${d.items.length === 1 ? "award" : "awards"} and selections, each linked to its source`, evidence: true });
  let body = head.svg;
  let y = head.y + (sheet ? SHEET_GAP : 8);
  const x = sheet ? SHEET_INSET : head.x;
  const w = WIDTH - x * 2;
  if (sheet) {
    const h = d.items.length * 38 + 14;
    body += ctx.theme.panel({ x, y, w, h, t: ctx.t });
    body += achievementRows(d.items, ctx, x + 20, y + 26, w - 40).svg;
    y += h + 4;
  } else {
    body += ctx.theme.divider({ x1: x, x2: x + w, y, t: ctx.t });
    y += 26;
    const rows = achievementRows(d.items, ctx, x, y, w);
    body += rows.svg;
    y += rows.height - 4;
  }
  return finish(m, ctx, body, y, d.footer);
}

export function renderStack(m: ComponentModel, ctx: RenderContext): string {
  const d = m.data as StackData;
  const { theme, t, book } = ctx;
  const sheet = isSheet(ctx);
  const leader = d.langs[0];
  const head = intro(ctx, { eyebrow: "Languages · Weighted by authorship", headline: leader ? `Mostly ${leader.name}, measured on code actually written` : "Languages", verified: true });
  let body = head.svg;
  let y = head.y + (sheet ? SHEET_GAP : 10);
  const x = sheet ? SHEET_INSET + 20 : head.x;
  const w = WIDTH - x * 2;
  const top = y;
  if (sheet) y += 22;
  let bx = x;
  body += `<clipPath id="tm-bar"><rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="10" rx="5"/></clipPath><g clip-path="url(#tm-bar)">`;
  // Monochrome themes shade languages in ink, darkest first, with a hairline gap between segments.
  const shade = (i: number) => (theme.monochrome ? { fill: t.text, op: Math.max(0.16, 1 - i * 0.14) } : { fill: d.langs[i]!.color, op: 1 });
  d.langs.forEach((l, i) => {
    const lw = l.share * w;
    const s = shade(i);
    body += `<rect x="${n(bx)}" y="${n(y)}" width="${n(theme.monochrome ? Math.max(0, lw - 1.5) : lw + 0.5)}" height="10" fill="${esc(s.fill)}"${s.op < 1 ? ` fill-opacity="${n(s.op)}"` : ""}/>`;
    bx += lw;
  });
  body += `</g>`;
  y += 36;
  const cols = 4;
  const colW = w / cols;
  d.langs.forEach((l, i) => {
    const cx = x + (i % cols) * colW;
    const cy = y + Math.floor(i / cols) * 24;
    const s = shade(i);
    body += `<circle cx="${n(cx + 4)}" cy="${n(cy - 4)}" r="4" fill="${esc(s.fill)}"${s.op < 1 ? ` fill-opacity="${n(s.op)}"` : ""}/>`;
    body += text(book, "sans-500", 13, cx + 16, cy, t.text, fitText(book, "sans-500", 13, l.name, colW - 80));
    body += meta(ctx, cx + colW - 18, cy, t.muted, l.label, { anchor: "end" });
  });
  y += Math.ceil(d.langs.length / cols) * 24 - 10;
  if (sheet) {
    body = theme.panel({ x: SHEET_INSET, y: top, w: WIDTH - SHEET_INSET * 2, h: y - top + 16, t }) + body;
    y += 20;
  }
  return finish(m, ctx, body, y, d.footer);
}
