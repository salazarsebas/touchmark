import type { ComponentModel, HeaderData } from "../../model/models";
import { drawHalftone, drawPortrait } from "../portrait";
import { HALFTONE_LEVELS } from "../../data/portrait";
import { text } from "../svg";
import { balanceText, fitText } from "../text";
import { isSheet, type RenderContext, SHEET_GAP, SHEET_INSET, snapshotLabel, styled, WIDTH } from "./context";

export function renderHeader(m: ComponentModel, ctx: RenderContext): string {
  const d = m.data as HeaderData;
  if (d.portrait?.length) return renderPortraitHeader(m, ctx, ctx.mode === "dark" && d.portraitLight?.length ? d.portraitLight : d.portrait, d.portraitStyle ?? "ascii");
  const { theme, t, book } = ctx;
  const sheet = isSheet(ctx);
  const P = theme.padding;
  const inner = sheet ? SHEET_INSET + 20 : P;
  const textWidth = WIDTH - inner * 2;

  let y = sheet ? SHEET_INSET + 32 : 40;
  let body = theme.eyebrow({ x: inner, y, t, text: sheet ? "Profile" : "Profile · Verified impact", verified: true, right: WIDTH - inner });
  y += 44;
  body += text(book, "sans-600", 30, inner, y, t.text, fitText(book, "sans-600", 30, d.name, textWidth, -0.6), { spacing: -0.6 });
  y += 24;
  body += styled(ctx, theme.role, inner, y, theme.role.accent ? t.accent : t.muted, d.role, { max: textWidth });
  y += 26;
  const thesis = balanceText(book, "sans-400", 14.5, d.thesis, textWidth, 2);
  thesis.forEach((line, i) => {
    body += text(book, "sans-400", 14.5, inner, y + i * 21, t.muted, line, { cls: "tm-desc" });
  });
  y += (thesis.length - 1) * 21 + 22;

  const count = Math.max(1, d.metrics.length);
  if (sheet) {
    const panel = theme.panel({ x: SHEET_INSET, y: SHEET_INSET, w: WIDTH - SHEET_INSET * 2, h: y - SHEET_INSET, t });
    body = panel + body;
    y += SHEET_GAP;
    const w = (WIDTH - SHEET_INSET * 2 - SHEET_GAP * (count - 1)) / count;
    d.metrics.forEach((mv, i) => {
      body += theme.metric({ x: SHEET_INSET + i * (w + SHEET_GAP), y, w, t, label: mv.label, value: mv.value, ...(mv.delta ? { delta: mv.delta } : {}) });
    });
    y += theme.metricHeight - SHEET_GAP;
  } else {
    body += theme.divider({ x1: P, x2: WIDTH - P, y, t });
    y += 4;
    const w = (WIDTH - P * 2) / count;
    d.metrics.forEach((mv, i) => {
      body += theme.metric({ x: P + i * w, y, w, t, label: mv.label, value: mv.value, first: i === 0, ...(mv.delta ? { delta: mv.delta } : {}) });
    });
    y += theme.metricHeight;
  }

  const height = Math.ceil(y + theme.footerHeight);
  return theme.frame({ width: WIDTH, height, t, body, title: m.title, desc: m.alt, footer: { left: d.footer, right: snapshotLabel(ctx) } });
}

const PORTRAIT_W = 250;
const GUTTER = 36;

/** Header with the ASCII portrait on the left and name, thesis and metrics stacked on the right. */
function renderPortraitHeader(m: ComponentModel, ctx: RenderContext, rows: string[], style: "halftone" | "ascii"): string {
  const d = m.data as HeaderData;
  const { theme, t, book, animations } = ctx;
  const sheet = isSheet(ctx);
  const inner = sheet ? SHEET_INSET + 20 : theme.padding;

  let y = sheet ? SHEET_INSET + 32 : 40;
  let body = theme.eyebrow({ x: inner, y, t, text: sheet ? "Profile" : "Profile · Verified impact", verified: true, right: WIDTH - inner });
  y += 22;
  const top = y;

  const portrait = style === "halftone" ? drawHalftone(t, rows, inner, top, PORTRAIT_W, HALFTONE_LEVELS, animations) : drawPortrait(book, t, rows, inner, top, PORTRAIT_W, animations);
  const tx = inner + PORTRAIT_W + GUTTER;
  const tw = WIDTH - inner - tx;

  // Lay the text column out from 0, then center it against the portrait.
  let ty = 30;
  let col = text(book, "sans-600", 28, tx, ty, t.text, fitText(book, "sans-600", 28, d.name, tw, -0.6), { spacing: -0.6 });
  ty += 22;
  col += styled(ctx, theme.role, tx, ty, theme.role.accent ? t.accent : t.muted, d.role, { max: tw });
  ty += 26;
  const thesis = balanceText(book, "sans-400", 14, d.thesis, tw, 4);
  thesis.forEach((line, i) => {
    col += text(book, "sans-400", 14, tx, ty + i * 20.5, t.muted, line, { cls: "tm-desc" });
  });
  ty += (thesis.length - 1) * 20.5 + 18;
  const splitAt = col.length;

  const count = Math.max(1, d.metrics.length);
  const columnH = ty + theme.metricHeight + 4;
  const shift = top + Math.max(0, (portrait.height - columnH) / 2);
  const metricsY = shift + ty;
  if (sheet) {
    const w = (tw + 12 - SHEET_GAP * (count - 1)) / count;
    d.metrics.forEach((mv, i) => {
      col += theme.metric({ x: tx - 12 + i * (w + SHEET_GAP), y: metricsY, w, t, label: mv.label, value: mv.value, ...(mv.delta ? { delta: mv.delta } : {}) });
    });
  } else {
    col += theme.divider({ x1: tx, x2: WIDTH - inner, y: metricsY, t });
    const w = tw / count;
    d.metrics.forEach((mv, i) => {
      col += theme.metric({ x: tx + i * w, y: metricsY + 4, w, t, label: mv.label, value: mv.value, first: i === 0, ...(mv.delta ? { delta: mv.delta } : {}) });
    });
  }
  col = `<g transform="translate(0 ${Math.round(shift * 100) / 100})">${col.slice(0, splitAt)}</g>${col.slice(splitAt)}`;
  const bottom = Math.max(top + portrait.height, metricsY + theme.metricHeight + (sheet ? 0 : 4)) + (sheet ? 14 : 8);
  if (sheet) body = theme.panel({ x: SHEET_INSET, y: SHEET_INSET, w: WIDTH - SHEET_INSET * 2, h: bottom - SHEET_INSET, t }) + body;
  body += portrait.svg + col;

  const height = Math.ceil(bottom + theme.footerHeight);
  const svg = theme.frame({ width: WIDTH, height, t, body, title: m.title, desc: m.alt, footer: { left: d.footer, right: snapshotLabel(ctx) } });
  return portrait.style ? svg.replace("/*TM_FONTS*/", `/*TM_FONTS*/${portrait.style}`) : svg;
}
