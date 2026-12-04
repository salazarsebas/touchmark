import type { ComponentModel, PortraitData } from "../../model/models";
import { drawHalftone, drawPortrait } from "../portrait";
import { HALFTONE_LEVELS } from "../../data/portrait";
import { isSheet, type RenderContext, SHEET_INSET, snapshotLabel } from "./context";

/** Narrow card meant to sit beside another image, for example in a two-column table. */
export const PORTRAIT_CARD_WIDTH = 400;

export function renderPortrait(m: ComponentModel, ctx: RenderContext): string {
  const d = m.data as PortraitData;
  const { theme, t, book, animations } = ctx;
  const sheet = isSheet(ctx);
  const inner = sheet ? SHEET_INSET + 20 : theme.padding;
  const W = PORTRAIT_CARD_WIDTH;

  let y = sheet ? SHEET_INSET + 30 : 40;
  let body = theme.eyebrow({ x: inner, y, t, text: `Portrait · @${d.login}`, right: W - inner, maxWidth: W - inner * 2 });
  y += 22;
  const rows = ctx.mode === "dark" && d.rowsLight?.length ? d.rowsLight : d.rows;
  const p = d.style === "halftone" ? drawHalftone(t, rows, inner, y, W - inner * 2, HALFTONE_LEVELS, animations) : drawPortrait(book, t, rows, inner, y, W - inner * 2, animations);
  y += p.height + (sheet ? 16 : 10);
  if (sheet) body = theme.panel({ x: SHEET_INSET, y: SHEET_INSET, w: W - SHEET_INSET * 2, h: y - SHEET_INSET, t }) + body;
  body += p.svg;

  const svg = theme.frame({ width: W, height: Math.ceil(y + theme.footerHeight), t, body, title: m.title, desc: m.alt, footer: { left: d.footer, right: snapshotLabel(ctx) } });
  return p.style ? svg.replace("/*TM_FONTS*/", `/*TM_FONTS*/${p.style}`) : svg;
}
