import type { Accent, ThemeName } from "../config/schema";

export type Mode = "dark" | "light";

export interface Tokens {
  bg: string;
  bgGlow: string;
  surface: string;
  border: string;
  text: string;
  muted: string;
  faint: string;
  accent: string;
  accentSoft: string;
  positive: string;
}

type Base = Omit<Tokens, "accent" | "accentSoft">;

const BASES: Record<ThemeName, Record<Mode, Base>> = {
  instrument: {
    dark: { bg: "#06080c", bgGlow: "#0f1b2e", surface: "#0a0d13", border: "#1c2230", text: "#e8edf5", muted: "#8995aa", faint: "#3b4a66", positive: "#5fd0a0" },
    light: { bg: "#fbfcfd", bgGlow: "#e9f0fa", surface: "#ffffff", border: "#d8dee8", text: "#0d1420", muted: "#566276", faint: "#b4bdcb", positive: "#0d7a3e" },
  },
  folio: {
    dark: { bg: "#09090b", bgGlow: "#141417", surface: "#111113", border: "#232327", text: "#f4f4f5", muted: "#a1a1aa", faint: "#3f3f46", positive: "#4ade80" },
    light: { bg: "#ffffff", bgGlow: "#f6f6f7", surface: "#fafafa", border: "#e4e4e7", text: "#09090b", muted: "#52525b", faint: "#d4d4d8", positive: "#15803d" },
  },
  specsheet: {
    dark: { bg: "#0b0c0f", bgGlow: "#ffffff12", surface: "#111318", border: "#1f2229", text: "#f1f3f6", muted: "#8f96a2", faint: "#2a2e37", positive: "#7ee2a8" },
    light: { bg: "#f2f3f5", bgGlow: "#00000014", surface: "#ffffff", border: "#e1e4e9", text: "#0e1116", muted: "#575e6a", faint: "#c9ced6", positive: "#0d7a3e" },
  },
};

const ACCENT: Record<Accent, Record<Mode, string>> = {
  blue: { dark: "#6aaeff", light: "#004D98" },
  green: { dark: "#4ade80", light: "#0f7a3d" },
  amber: { dark: "#f5b84a", light: "#8a5700" },
  violet: { dark: "#a99bff", light: "#5a3fc4" },
  rose: { dark: "#ff7aa2", light: "#b0204f" },
  lime: { dark: "#c6ff3d", light: "#4a6b00" },
  /** Ink: the theme's text color, for a fully monochrome card. */
  mono: { dark: "#f4f4f5", light: "#09090b" },
};

export function tokens(theme: ThemeName, mode: Mode, accent: Accent): Tokens {
  const a = ACCENT[accent][mode];
  return { ...BASES[theme][mode], accent: a, accentSoft: `${a}26` };
}

function luminance(hex: string): number {
  const h = hex.replace("#", "").slice(0, 6);
  const [r, g, b] = [0, 2, 4].map((i) => {
    const c = parseInt(h.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG 2 contrast ratio between two opaque hex colors. */
export function contrast(fg: string, bg: string): number {
  const [a, b] = [luminance(fg), luminance(bg)].sort((x, y) => y - x) as [number, number];
  return (a + 0.05) / (b + 0.05);
}
