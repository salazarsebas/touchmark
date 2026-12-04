import type { FontBook } from "../fonts";
import type { Tokens } from "../palette";
import type { Theme } from "../themes";
import type { TypeStyle } from "../themes/types";
import { measureSpaced, text, type TextOptions } from "../svg";
import { fitText } from "../text";

export const WIDTH = 830;

export interface RenderContext {
  theme: Theme;
  t: Tokens;
  book: FontBook;
  animations: boolean;
  snapshotDate: string;
  /** Which variant is being drawn; some art (the portrait) differs by mode, not just by color. */
  mode: "dark" | "light";
}

/** Inset of modular panels inside the specsheet frame. */
export const SHEET_INSET = 8;
export const SHEET_GAP = 6;

export const isSheet = (ctx: RenderContext) => ctx.theme.name === "specsheet";
export const snapshotLabel = (ctx: RenderContext) => `SNAPSHOT ${ctx.snapshotDate} UTC`;

const cased = (style: TypeStyle, s: string) => (style.caps ? s.toUpperCase() : s);

/** Draws text in one of the theme's type styles, fitted to `max` when given. */
export function styled(ctx: RenderContext, style: TypeStyle, x: number, y: number, fill: string, s: string, o: TextOptions & { max?: number } = {}): string {
  const { max, ...rest } = o;
  const content = cased(style, s);
  const fitted = max !== undefined ? fitText(ctx.book, style.face, style.size, content, max, style.spacing) : content;
  return text(ctx.book, style.face, style.size, x, y, fill, fitted, { ...(style.spacing ? { spacing: style.spacing } : {}), ...rest });
}

/** Width of `s` in one of the theme's type styles, including letter-spacing and case. */
export function styledWidth(ctx: RenderContext, style: TypeStyle, s: string): number {
  return measureSpaced(ctx.book, style.face, style.size, cased(style, s), style.spacing);
}

export const label = (ctx: RenderContext, x: number, y: number, fill: string, s: string, o: TextOptions & { max?: number } = {}) => styled(ctx, ctx.theme.label, x, y, fill, s, o);
export const meta = (ctx: RenderContext, x: number, y: number, fill: string, s: string, o: TextOptions & { max?: number } = {}) => styled(ctx, ctx.theme.meta, x, y, fill, s, o);
