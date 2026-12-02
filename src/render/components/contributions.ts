import type { ComponentModel, ContributionsData } from "../../model/models";
import { planSnake } from "../snake";
import { n, text } from "../svg";
import { finish, intro } from "./sections";
import { isSheet, type RenderContext, SHEET_GAP, SHEET_INSET, WIDTH } from "./context";

const LEVEL_OPACITY = [0, 0.3, 0.5, 0.74, 1];
const SEGMENTS = [1, 0.78, 0.58, 0.42, 0.28];

const r1 = (v: number) => Math.round(v * 10) / 10;

export function renderContributions(m: ComponentModel, ctx: RenderContext): string {
  const d = m.data as ContributionsData;
  const { theme, t, book, animations } = ctx;
  const sheet = isSheet(ctx);
  const head = intro(ctx, { eyebrow: "Contributions · Last 12 months", headline: `${d.total} contributions in the last year`, verified: true });
  let body = head.svg;

  const pad = sheet ? SHEET_INSET + 20 : theme.padding;
  const gridW = WIDTH - pad * 2;
  const cols = d.weeks.length;
  // Integer pitch keeps every cell on whole pixels, so the patterned empty grid and the active cells line up exactly.
  const pitch = Math.floor(gridW / cols);
  const cell = pitch - 3;
  const x0 = pad + Math.floor((gridW - pitch * cols) / 2);
  const top = head.y + (sheet ? SHEET_GAP + 34 : 34);
  const panelTop = head.y + SHEET_GAP;

  // Month labels above the grid.
  for (const mo of d.months) body += text(book, "mono-400", 9, x0 + mo.week * pitch, top - 10, t.muted, mo.label.toUpperCase(), { spacing: 0.8 });

  // Empty cells as one patterned rect; active cells drawn on top with <use>.
  const rows = 7;
  body +=
    `<defs><pattern id="tm-cal" x="${n(x0)}" y="${n(top)}" width="${n(pitch)}" height="${n(pitch)}" patternUnits="userSpaceOnUse"><rect width="${n(cell)}" height="${n(cell)}" rx="2.5" fill="${t.text}" fill-opacity=".07"/></pattern>` +
    LEVEL_OPACITY.slice(1)
      .map((o, i) => `<rect id="tm-l${i + 1}" width="${n(cell)}" height="${n(cell)}" rx="2.5" fill="${t.accent}" fill-opacity="${o}"/>`)
      .join("") +
    `</defs><rect x="${n(x0)}" y="${n(top)}" width="${n(pitch * cols)}" height="${n(pitch * rows)}" fill="url(#tm-cal)"/>`;

  const plan = animations ? planSnake(d.weeks) : null;
  const stepTime = plan && plan.steps ? Math.min(0.09, Math.max(0.035, 32 / plan.steps)) : 0;
  const duration = plan ? r1(Math.max(6, plan.steps * stepTime)) : 0;

  d.weeks.forEach((col, x) =>
    col.forEach((level, y) => {
      if (!level) return;
      const eaten = plan?.eatenAt[`${x},${y}`];
      const anim = eaten !== undefined ? ` class="tm-e" style="animation-delay:${r1(eaten * stepTime)}s"` : "";
      body += `<use href="#tm-l${level}" x="${n(r1(x0 + x * pitch))}" y="${n(r1(top + y * pitch))}"${anim}/>`;
    }),
  );

  let style = "";
  if (plan && plan.points.length > 1) {
    const frames = plan.points
      .map((p, i) => `${r1((plan.at[i]! / Math.max(1, plan.steps)) * 100)}%{transform:translate(${r1(p.x * pitch)}px,${r1(p.y * pitch)}px)}`)
      .join("");
    style =
      `@keyframes tm-snake{${frames}}` +
      `@keyframes tm-eat{0%,86%{opacity:0}95%,100%{opacity:1}}` +
      `.tm-seg{animation:tm-snake ${duration}s linear infinite}.tm-e{animation:tm-eat ${duration}s linear infinite}` +
      `@media (prefers-reduced-motion: reduce){.tm-seg{animation:none;opacity:0}.tm-e{animation:none}}`;
    const inset = 1.2;
    body += `<g transform="translate(${n(x0 + inset)} ${n(top + inset)})">`;
    for (let k = SEGMENTS.length - 1; k >= 0; k--) {
      body += `<rect class="tm-seg" style="animation-delay:${(k * stepTime).toFixed(3)}s" width="${n(cell - inset * 2)}" height="${n(cell - inset * 2)}" rx="${k === 0 ? 3.5 : 2.5}" fill="${k === 0 ? t.text : t.accent}" fill-opacity="${SEGMENTS[k]}"/>`;
    }
    body += `</g>`;
  }

  // Legend, laid out from the right edge: LESS [0][1][2][3][4] MORE
  let y = top + rows * pitch + 22;
  const right = x0 + pitch * cols - 3;
  const sw = cell;
  const moreW = book.measure("mono-400", 9.5, "MORE") + 3;
  let lx = right - moreW - 10 - 5 * (sw + 3) + 3;
  body += text(book, "mono-400", 9.5, lx - 10, y, t.muted, "LESS", { anchor: "end", spacing: 0.8 });
  LEVEL_OPACITY.forEach((o, i) => {
    body += `<rect x="${n(lx)}" y="${n(y - sw + 2)}" width="${n(sw)}" height="${n(sw)}" rx="2.5" fill="${i === 0 ? t.text : t.accent}" fill-opacity="${i === 0 ? 0.07 : o}"/>`;
    lx += sw + 3;
  });
  body += text(book, "mono-400", 9.5, right, y, t.muted, "MORE", { anchor: "end", spacing: 0.8 });
  y += 8;

  if (sheet) {
    body = body.replace(head.svg, head.svg + theme.panel({ x: SHEET_INSET, y: panelTop, w: WIDTH - SHEET_INSET * 2, h: y - panelTop + 10, t }));
    y += 16;
  }
  const svg = finish(m, ctx, body, y, d.footer);
  return style ? svg.replace("/*TM_FONTS*/", `/*TM_FONTS*/${style}`) : svg;
}
