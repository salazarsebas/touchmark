import type { ThemeName } from "../../config/schema";
import type { FaceId, FontBook } from "../fonts";
import type { Tokens } from "../palette";

export interface FrameOptions {
  width: number;
  height: number;
  t: Tokens;
  body: string;
  title: string;
  desc: string;
  footer: { left: string; right: string };
  style?: string;
}

export interface MetricOptions {
  x: number;
  y: number;
  w: number;
  t: Tokens;
  label: string;
  value: string;
  delta?: string;
  first?: boolean;
}

/** A text style a theme applies to small labels and secondary data. */
export interface TypeStyle {
  face: FaceId;
  size: number;
  spacing: number;
  /** Labels are written in sentence case and uppercased by themes that want caps. */
  caps: boolean;
}

export interface Theme {
  name: ThemeName;
  /** Small labels: section titles, metric captions, legends, dates. */
  label: TypeStyle;
  /** Secondary data next to a label: counts, repository names, sizes. */
  meta: TypeStyle;
  /** The role line under the name on the header card. */
  role: TypeStyle & { accent: boolean };
  /** Draw category colors (languages) as shades of ink instead of their own hues. */
  monochrome: boolean;
  book: FontBook;
  /** Inner horizontal padding of the card. */
  padding: number;
  /** Vertical space a metric cell occupies. */
  metricHeight: number;
  /** Height reserved for the footer row at the bottom of the frame. */
  footerHeight: number;
  frame(o: FrameOptions): string;
  eyebrow(o: { x: number; y: number; t: Tokens; text: string; verified?: boolean; evidence?: boolean; right?: number; maxWidth?: number }): string;
  metric(o: MetricOptions): string;
  chip(o: { x: number; y: number; t: Tokens; text: string }): { svg: string; width: number };
  divider(o: { x1: number; x2: number; y: number; t: Tokens }): string;
  /** Optional panel behind a group of content (specsheet draws modular blocks; instrument draws nothing). */
  panel(o: { x: number; y: number; w: number; h: number; t: Tokens }): string;
}
