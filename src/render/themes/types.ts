import type { ThemeName } from "../../config/schema";
import type { FontBook } from "../fonts";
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

export interface Theme {
  name: ThemeName;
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
