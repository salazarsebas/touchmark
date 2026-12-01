import { formatMonth } from "../../model/format";
import type { AchievementView, ComponentModel, ProjectData } from "../../model/models";
import { sparkline } from "../sparkline";
import { measureSpaced, n, text } from "../svg";
import { fitText, wrapText } from "../text";
import { isSheet, type RenderContext, SHEET_GAP, SHEET_INSET, snapshotLabel, WIDTH } from "./context";

const SPARK_W = 230;
const SPARK_H = 56;

function statusTag(d: ProjectData, ctx: RenderContext, x: number, y: number): string {
  const { t, book } = ctx;
  if (!d.live || !d.host) return "";
  const label = `LIVE · ${d.host.toUpperCase()}`;
  const w = measureSpaced(book, "mono-400", 10.5, label, 1.1);
  return (
    `<circle cx="${n(x - w - 10)}" cy="${n(y - 3.5)}" r="5" fill="${t.positive}" fill-opacity=".2" class="tm-pulse"/>` +
    `<circle cx="${n(x - w - 10)}" cy="${n(y - 3.5)}" r="2.6" fill="${t.positive}"/>` +
    text(book, "mono-400", 10.5, x, y, t.positive, label, { spacing: 1.1, anchor: "end" })
  );
}

function achievementRows(list: AchievementView[], ctx: RenderContext, x: number, y: number, w: number): { svg: string; height: number } {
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
      svg += `<circle cx="${n(cx)}" cy="${n(ry + 4.5)}" r="6" fill="${t.accent}" fill-opacity=".16"/><path d="M${n(cx - 2.8)},${n(ry + 4.6)} l2,2 l3.8,-4" fill="none" stroke="${t.accent}" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>`;
    }
  });
  return { svg, height: list.length * row };
}

export function renderProject(m: ComponentModel, ctx: RenderContext): string {
  const d = m.data as ProjectData;
  return isSheet(ctx) ? renderSheet(m, d, ctx) : renderInstrument(m, d, ctx);
}

function eyebrowText(d: ProjectData): string {
  return [d.code, ...d.stack].join(" · ");
}

function renderInstrument(m: ComponentModel, d: ProjectData, ctx: RenderContext): string {
  const { theme, t, book, animations } = ctx;
  const P = theme.padding;
  const right = WIDTH - P;
  const hasSpark = d.spark.length >= 2;
  let y = 40;
  let body = theme.eyebrow({ x: P, y, t, text: eyebrowText(d), verified: d.evidence === "traction", evidence: d.evidence === "recognition" || (d.evidence === "product" && !d.live), right });
  body += statusTag(d, ctx, right, y);
  y += 42;
  body += text(book, "sans-600", 28, P, y, t.text, fitText(book, "sans-600", 28, d.name, WIDTH - P * 2 - (hasSpark ? SPARK_W + 30 : 0)), { spacing: -0.6 });
  y += 26;
  const descW = WIDTH - P * 2 - (hasSpark ? SPARK_W + 40 : 0);
  const lines = d.description ? wrapText(book, "sans-400", 13.5, d.description, descW, 2) : [];
  lines.forEach((line, i) => {
    body += text(book, "sans-400", 13.5, P, y + i * 20, t.muted, line, { cls: "tm-desc" });
  });
  y += Math.max(0, lines.length - 1) * 20;
  if (hasSpark) {
    const sx = right - SPARK_W;
    const sy = 66;
    body += text(book, "mono-400", 9.5, right, sy - 8, t.muted, d.sparkLabel.toUpperCase(), { spacing: 1, anchor: "end" });
    body += `<g transform="translate(${n(sx)} ${n(sy)})">${sparkline({ values: d.spark, w: SPARK_W, h: SPARK_H, color: t.accent, animate: animations, id: "tm-spark" })}</g>`;
    y = Math.max(y, sy + SPARK_H);
  }
  y += 24;

  if (d.metrics.length) {
    body += theme.divider({ x1: P, x2: right, y, t });
    y += 4;
    const w = (WIDTH - P * 2) / 4;
    d.metrics.forEach((mv, i) => {
      body += theme.metric({ x: P + i * w, y, w, t, label: mv.label, value: mv.value, first: i === 0, ...(mv.delta ? { delta: mv.delta } : {}) });
    });
    y += theme.metricHeight;
  }
  if (d.achievements.length) {
    body += theme.divider({ x1: P, x2: right, y, t });
    y += 26;
    const rows = achievementRows(d.achievements, ctx, P, y, WIDTH - P * 2);
    body += rows.svg;
    y += rows.height - 4;
  }
  const height = Math.ceil(y + theme.footerHeight);
  return theme.frame({ width: WIDTH, height, t, body, title: m.title, desc: m.alt, footer: { left: d.footer, right: snapshotLabel(ctx) } });
}

function renderSheet(m: ComponentModel, d: ProjectData, ctx: RenderContext): string {
  const { theme, t, book, animations } = ctx;
  const I = SHEET_INSET;
  const G = SHEET_GAP;
  const hasSpark = d.spark.length >= 2;
  const cells = d.metrics.slice(0, hasSpark ? 3 : 4);
  const hasGrid = cells.length > 0;
  const leftW = hasGrid ? Math.round((WIDTH - I * 2 - G) * 0.54) : WIDTH - I * 2;
  const cellH = theme.metricHeight - G;
  const gridH = cellH * 2 + G;
  const px = I + 20;

  let left = "";
  let y = I + 30;
  left += theme.eyebrow({ x: px, y, t, text: d.code, verified: d.evidence === "traction", evidence: d.evidence !== "traction" && !d.live, right: I + leftW - 16 });
  if (d.live) left += statusTag(d, ctx, I + leftW - 16, y);
  y += 36;
  left += text(book, "sans-600", 26, px, y, t.text, fitText(book, "sans-600", 26, d.name, leftW - 40), { spacing: -0.5 });
  y += 24;
  const lines = d.description ? wrapText(book, "sans-400", 12.5, d.description, leftW - 40, 2) : [];
  lines.forEach((line, i) => {
    left += text(book, "sans-400", 12.5, px, y + i * 18, t.muted, line, { cls: "tm-desc" });
  });
  y += Math.max(0, lines.length - 1) * 18 + 18;
  let cx = px;
  for (const s of d.stack) {
    const chip = theme.chip({ x: cx, y, t, text: s });
    left += chip.svg;
    cx += chip.width + 6;
  }
  if (d.stack.length) y += 20;
  const leftH = Math.max(hasGrid ? gridH : 0, y + 16 - I);

  let body = theme.panel({ x: I, y: I, w: leftW, h: leftH, t }) + left;
  let bottom = I + leftH;

  if (hasGrid) {
    const gx = I + leftW + G;
    const cw = (WIDTH - I - gx - G) / 2;
    const ch = (leftH - G) / 2;
    cells.forEach((mv, i) => {
      const x = gx + (i % 2) * (cw + G);
      const yy = I + Math.floor(i / 2) * (ch + G);
      body += theme.metric({ x, y: yy + (ch - cellH) / 2, w: cw, t, label: mv.label, value: mv.value, ...(mv.delta ? { delta: mv.delta } : {}) });
    });
    if (hasSpark) {
      const x = gx + cw + G;
      const yy = I + ch + G;
      body += theme.panel({ x, y: yy + (ch - cellH) / 2, w: cw, h: cellH, t });
      body += text(book, "mono-400", 9.5, x + 14, yy + (ch - cellH) / 2 + 22, t.muted, "90D TREND", { spacing: 1 });
      body += `<g transform="translate(${n(x + 14)} ${n(yy + (ch - cellH) / 2 + 30)})">${sparkline({ values: d.spark, w: cw - 28, h: cellH - 40, color: t.accent, animate: animations, id: "tm-spark" })}</g>`;
    }
  }

  if (d.achievements.length) {
    const top = bottom + G;
    const rowsH = d.achievements.length * 38 + 14;
    body += theme.panel({ x: I, y: top, w: WIDTH - I * 2, h: rowsH, t });
    body += achievementRows(d.achievements, ctx, I + 20, top + 26, WIDTH - I * 2 - 40).svg;
    bottom = top + rowsH;
  }

  const height = Math.ceil(bottom + theme.footerHeight + 4);
  return theme.frame({ width: WIDTH, height, t, body, title: m.title, desc: m.alt, footer: { left: d.footer, right: snapshotLabel(ctx) } });
}
