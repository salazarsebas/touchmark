import type { FontBook } from "../fonts";
import type { Tokens } from "../palette";
import type { Theme } from "../themes";

export const WIDTH = 830;

export interface RenderContext {
  theme: Theme;
  t: Tokens;
  book: FontBook;
  animations: boolean;
  snapshotDate: string;
}

/** Inset of modular panels inside the specsheet frame. */
export const SHEET_INSET = 8;
export const SHEET_GAP = 6;

export const isSheet = (ctx: RenderContext) => ctx.theme.name === "specsheet";
export const snapshotLabel = (ctx: RenderContext) => `SNAPSHOT ${ctx.snapshotDate} UTC`;
