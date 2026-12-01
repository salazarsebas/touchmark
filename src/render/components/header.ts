import type { ComponentModel, HeaderData } from "../../model/models";
import { text } from "../svg";
import { fitText, wrapText } from "../text";
import { isSheet, type RenderContext, SHEET_GAP, SHEET_INSET, snapshotLabel, WIDTH } from "./context";

export function renderHeader(m: ComponentModel, ctx: RenderContext): string {
  const d = m.data as HeaderData;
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
  body += text(book, "mono-400", 11, inner, y, t.accent, fitText(book, "mono-400", 11, d.role.toUpperCase(), textWidth, 1.2), { spacing: 1.2 });
  y += 26;
  const thesis = wrapText(book, "sans-400", 14.5, d.thesis, textWidth, 2);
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
