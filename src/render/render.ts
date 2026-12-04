import type { Accent, ComponentKind, ThemeName } from "../config/schema";
import type { ComponentModel } from "../model/models";
import { renderHeader } from "./components/header";
import { renderProject } from "./components/project";
import { renderContributions } from "./components/contributions";
import { renderPortrait } from "./components/portrait";
import { renderFocus, renderNotable } from "./components/focus";
import { renderAchievements, renderFootprint, renderMaintainer, renderStack } from "./components/sections";
import type { RenderContext } from "./components/context";
import type { FontBook } from "./fonts";
import { type Mode, tokens } from "./palette";
import { getTheme } from "./themes";

export interface RenderOptions {
  theme: ThemeName;
  mode: Mode;
  accent: Accent;
  animations: boolean;
  book: FontBook;
  snapshotDate: string;
}

type Renderer = (m: ComponentModel, ctx: RenderContext) => string;

export const RENDERERS: Partial<Record<ComponentKind, Renderer>> = {
  header: renderHeader,
  project: renderProject,
  maintainer: renderMaintainer,
  footprint: renderFootprint,
  achievements: renderAchievements,
  stack: renderStack,
  contributions: renderContributions,
  portrait: renderPortrait,
  focus: renderFocus,
  notable: renderNotable,
};

const BASE_STYLE = ".tm-num{font-variant-numeric:tabular-nums;font-feature-settings:'tnum'}";
const MOTION =
  ".tm-pulse{transform-box:fill-box;transform-origin:center;animation:tm-pulse 1.8s ease-out 2}" +
  "@keyframes tm-pulse{0%{transform:scale(.6);opacity:.9}100%{transform:scale(2.2);opacity:0}}" +
  "@media (prefers-reduced-motion: reduce){.tm-pulse{animation:none}}";

export async function renderComponent(m: ComponentModel, o: RenderOptions): Promise<string> {
  const render = RENDERERS[m.kind];
  if (!render) throw new Error(`no renderer for component kind "${m.kind}"`);
  o.book.reset();
  const ctx: RenderContext = { theme: getTheme(o.theme, o.book), t: tokens(o.theme, o.mode, o.accent), book: o.book, animations: o.animations, snapshotDate: o.snapshotDate, mode: o.mode };
  const svg = render(m, ctx);
  const css = await o.book.css();
  return svg.replace("/*TM_FONTS*/", css + BASE_STYLE + (o.animations ? MOTION : ""));
}
