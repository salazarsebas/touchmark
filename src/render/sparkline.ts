import { n } from "./svg";

export interface SparklineOptions {
  values: number[];
  w: number;
  h: number;
  color: string;
  animate: boolean;
  id: string;
}

/** Area sparkline with an end dot; returns "" when there is not enough data to draw a trend. */
export function sparkline(o: SparklineOptions): string {
  if (o.values.length < 2) return "";
  const min = Math.min(...o.values);
  const max = Math.max(...o.values);
  const pad = 3;
  const span = max - min;
  const xs = o.values.map((_, i) => (i / (o.values.length - 1)) * o.w);
  const ys = o.values.map((v) => (span === 0 ? o.h / 2 : pad + (1 - (v - min) / span) * (o.h - pad * 2)));
  const pts = xs.map((x, i) => `${n(x)},${n(ys[i]!)}`).join(" ");
  const area = `M${pts.split(" ").join(" L")} L${n(o.w)},${n(o.h)} L0,${n(o.h)}Z`;
  const lastX = xs[xs.length - 1]!;
  const lastY = ys[ys.length - 1]!;
  const grad = `${o.id}-fill`;
  // Progressive enhancement: the resting state is fully drawn; keyframes only run where CSS animation is supported.
  const style = o.animate
    ? `<style>.${o.id}-line{stroke-dasharray:1;animation:${o.id}-draw 1.4s cubic-bezier(.2,.7,.2,1) .2s backwards}.${o.id}-area,.${o.id}-dot{animation:${o.id}-fade .6s ease 1.2s backwards}@keyframes ${o.id}-draw{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}@keyframes ${o.id}-fade{from{opacity:0}to{opacity:1}}@media (prefers-reduced-motion: reduce){.${o.id}-line,.${o.id}-area,.${o.id}-dot{animation:none}}</style>`
    : "";
  return (
    style +
    `<defs><linearGradient id="${grad}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${o.color}" stop-opacity=".26"/><stop offset="1" stop-color="${o.color}" stop-opacity="0"/></linearGradient></defs>` +
    `<path class="${o.id}-area" d="${area}" fill="url(#${grad})"/>` +
    `<polyline class="${o.id}-line" pathLength="1" fill="none" stroke="${o.color}" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" points="${pts}"/>` +
    `<circle class="${o.id}-dot" cx="${n(lastX)}" cy="${n(lastY)}" r="2.6" fill="${o.color}"/>`
  );
}
