import { readFile } from "node:fs/promises";
import { isAbsolute, join, relative, resolve } from "node:path";
import { decodeImage, type RGBAImage } from "./image";

/**
 * Sparse to dense, calibrated to JetBrains Mono: each step adds roughly the same amount of ink, measured by
 * rasterizing the glyphs. The leading space keeps the background empty.
 */
export const RAMP = " .-:~=+*coad#8BW@";
/** Ink coverage of each RAMP glyph as a share of its cell, measured at 100 px. */
const COVERAGE = [0, 0.029, 0.036, 0.055, 0.075, 0.096, 0.101, 0.136, 0.144, 0.165, 0.184, 0.199, 0.206, 0.231, 0.242, 0.274, 0.28];

/** Character width divided by line height for the portrait grid (JetBrains Mono at 0.6em advance, 1.2 line height). */
export const CELL_ASPECT = 0.5;

export type PortraitStyle = "halftone" | "ascii";

/** Default grid width per style: dots read well a little finer than glyphs. */
export const DEFAULT_COLUMNS: Record<PortraitStyle, number> = { halftone: 64, ascii: 56 };

export interface Portrait {
  /** "halftone" rows are digits 0 to HALFTONE_LEVELS; "ascii" rows are RAMP glyphs. Absent before v1.4, meaning ascii. */
  style?: PortraitStyle;
  /** Dark ink on a light card: characters mark shadow. */
  rows: string[];
  /** Light ink on a dark card: characters mark light. Absent in snapshots taken before v1.4. */
  rowsLight?: string[];
  /** Where the image came from: "avatar" or a repository path. */
  source: string;
}

export interface AsciiOptions {
  columns: number;
  /** "dark" (default) puts ink where the image is dark; "light" puts it where the image is bright, for light text on a dark card. */
  ink?: "dark" | "light";
  cellAspect?: number;
}

/** Ink per cell (0 to 1) and which cells belong to the subject. */
export interface ToneGrid {
  cols: number;
  rows: number;
  ink: Float32Array;
  inside: Float32Array;
}

/**
 * Turns an image into a grid of ink amounts, isolating the subject from a plain or transparent background.
 *
 * Tone comes from a contrast-preserving gray (luminance blended with the subject's main color axis, so
 * colors of equal brightness still separate), sharpened with edges and local contrast.
 */
export function toneGrid(img: RGBAImage, o: AsciiOptions): ToneGrid {
  const { width: W, height: H } = img;
  const fg = subjectMask(img);
  const gray = decolorize(img, fg);

  // Crop to the subject so it fills the grid. Percentiles ignore stray specks the flood fill left behind.
  const xs: number[] = [];
  const ys: number[] = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (fg[y * W + x]! > 0.5) (xs.push(x), ys.push(y));
  let [x0, y0, x1, y1] = [0, 0, W - 1, H - 1];
  if (xs.length >= W * H * 0.03 && xs.length <= W * H * 0.97) {
    xs.sort((a, b) => a - b);
    ys.sort((a, b) => a - b);
    const q = (v: number[], p: number) => v[Math.min(v.length - 1, Math.floor(v.length * p))]!;
    [x0, y0, x1, y1] = [q(xs, 0.01), q(ys, 0.01), q(xs, 0.99), q(ys, 0.99)];
  }
  const m = Math.round(Math.max(x1 - x0, y1 - y0) * 0.04);
  x0 = Math.max(0, x0 - m);
  y0 = Math.max(0, y0 - m);
  x1 = Math.min(W - 1, x1 + m);
  y1 = Math.min(H - 1, y1 + m);
  const cw = x1 - x0 + 1;
  const ch = y1 - y0 + 1;

  // Edges at source resolution: they carry the outlines that make a face recognizable.
  const edge = sobel(gray, W, H);

  const cols = o.columns;
  const rows = Math.max(1, Math.round(((cols * ch) / cw) * (o.cellAspect ?? CELL_ASPECT)));
  const cellL = new Float32Array(cols * rows);
  const cellE = new Float32Array(cols * rows);
  const cellA = new Float32Array(cols * rows);
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const sx0 = x0 + Math.floor((c * cw) / cols);
      const sx1 = Math.max(sx0 + 1, x0 + Math.floor(((c + 1) * cw) / cols));
      const sy0 = y0 + Math.floor((r * ch) / rows);
      const sy1 = Math.max(sy0 + 1, y0 + Math.floor(((r + 1) * ch) / rows));
      let sumL = 0;
      let sumE = 0;
      let sumA = 0;
      let count = 0;
      for (let y = sy0; y < sy1; y++)
        for (let x = sx0; x < sx1; x++) {
          const k = y * W + x;
          sumL += gray[k]! * fg[k]!;
          sumE += edge[k]! * fg[k]!;
          sumA += fg[k]!;
          count++;
        }
      const i = r * cols + c;
      cellA[i] = sumA / count;
      cellL[i] = sumA > 0 ? sumL / sumA : 1;
      cellE[i] = sumA > 0 ? sumE / sumA : 0;
    }

  // Local contrast: push each cell away from its neighborhood mean, so features survive the downsampling.
  const blurred = boxBlur(boxBlur(cellL, cols, rows), cols, rows);
  for (let i = 0; i < cellL.length; i++) if (cellA[i]! > 0) cellL[i] = cellL[i]! + 0.75 * (cellL[i]! - blurred[i]!);

  // Stretch the subject's own tonal range, so a flat photo still gets highlights and shadows.
  const inside = (i: number) => cellA[i]! > 0.5;
  const tones = [...cellL.filter((_, i) => inside(i))].sort((a, b) => a - b);
  const lo = tones.length ? tones[Math.floor(tones.length * 0.02)]! : 0;
  const hi = tones.length ? tones[Math.floor(tones.length * 0.98)]! : 1;
  const span = Math.max(0.08, hi - lo);
  const edges = [...cellE.filter((_, i) => inside(i))].sort((a, b) => a - b);
  const edgeHi = Math.max(1e-6, edges.length ? edges[Math.floor(edges.length * 0.95)]! : 1);

  // Target ink per cell, 0 to 1.
  const target = new Float32Array(cols * rows);
  for (let i = 0; i < target.length; i++) {
    const a = cellA[i]!;
    if (a < 0.35) continue;
    const t = Math.min(1, Math.max(0, (cellL[i]! - lo) / span));
    const e = Math.min(1, cellE[i]! / edgeHi);
    const tone = o.ink === "light" ? t ** 0.9 : (1 - t) ** 0.95;
    const dark = Math.min(1, tone * 0.82 + e * 0.38) * Math.min(1, a * 1.25);
    target[i] = dark;
  }
  return { cols, rows, ink: target, inside: cellA.map((v) => (v >= 0.35 ? 1 : 0)) };
}


/** Rows of ASCII from the calibrated ramp, with error diffusion so gradients stay smooth at small sizes. */
export function toAscii(img: RGBAImage, o: AsciiOptions): string[] {
  const { cols, rows, ink, inside } = toneGrid(img, o);
  const cellA = inside;
  const maxCov = COVERAGE[COVERAGE.length - 1]!;
  const target = ink.map((v) => v * maxCov);
  // Floyd-Steinberg error diffusion over the subject only; the background never receives ink.
  const out: string[] = [];
  for (let r = 0; r < rows; r++) {
    let line = "";
    for (let c = 0; c < cols; c++) {
      const i = r * cols + c;
      if (cellA[i]! < 0.35) {
        line += " ";
        continue;
      }
      const want = target[i]!;
      let k = 0;
      for (let j = 1; j < COVERAGE.length; j++) if (Math.abs(COVERAGE[j]! - want) < Math.abs(COVERAGE[k]! - want)) k = j;
      line += RAMP[k]!;
      const err = want - COVERAGE[k]!;
      const spread = (dc: number, dr: number, w: number) => {
        const cc = c + dc;
        const rr = r + dr;
        if (cc < 0 || cc >= cols || rr >= rows) return;
        const j = rr * cols + cc;
        if (cellA[j]! >= 0.35) target[j] = target[j]! + err * w;
      };
      spread(1, 0, 7 / 16);
      spread(-1, 1, 3 / 16);
      spread(0, 1, 5 / 16);
      spread(1, 1, 1 / 16);
    }
    out.push(line);
  }
  while (out.length > 1 && !out[0]!.trim()) out.shift();
  while (out.length > 1 && !out[out.length - 1]!.trim()) out.pop();
  return out;
}

/**
 * Gray that keeps color contrast: luminance blended with the projection onto the subject's first principal
 * color axis (oriented to agree with luminance). For a photo the two nearly match; for an illustration,
 * hues of equal brightness stop collapsing into the same gray. Transparent pixels composite onto white.
 */
export function decolorize(img: RGBAImage, fg: Float32Array): Float32Array {
  const { width: W, height: H, data } = img;
  const n = W * H;
  const lum = new Float32Array(n);
  let wsum = 0;
  const mean = [0, 0, 0];
  for (let i = 0; i < n; i++) {
    const a = data[i * 4 + 3]! / 255;
    const rgb = [0, 1, 2].map((c) => (data[i * 4 + c]! / 255) * a + (1 - a));
    lum[i] = 0.2126 * rgb[0]! + 0.7152 * rgb[1]! + 0.0722 * rgb[2]!;
    const w = fg[i]!;
    wsum += w;
    for (let c = 0; c < 3; c++) mean[c]! += rgb[c]! * w;
  }
  if (wsum < 1) return lum;
  for (let c = 0; c < 3; c++) mean[c]! /= wsum;
  const cov = [0, 0, 0, 0, 0, 0, 0, 0, 0];
  const px = (i: number, c: number) => {
    const a = data[i * 4 + 3]! / 255;
    return (data[i * 4 + c]! / 255) * a + (1 - a) - mean[c]!;
  };
  for (let i = 0; i < n; i++) {
    const w = fg[i]!;
    if (w <= 0) continue;
    const d = [px(i, 0), px(i, 1), px(i, 2)];
    for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) cov[a * 3 + b]! += d[a]! * d[b]! * w;
  }
  // Power iteration for the dominant eigenvector.
  let v = [0.577, 0.577, 0.577];
  for (let it = 0; it < 24; it++) {
    const nv = [0, 1, 2].map((a) => cov[a * 3]! * v[0]! + cov[a * 3 + 1]! * v[1]! + cov[a * 3 + 2]! * v[2]!);
    const len = Math.hypot(nv[0]!, nv[1]!, nv[2]!) || 1;
    v = nv.map((x) => x / len);
  }
  if (0.2126 * v[0]! + 0.7152 * v[1]! + 0.0722 * v[2]! < 0) v = v.map((x) => -x);
  const proj = new Float32Array(n);
  let pmin = Infinity;
  let pmax = -Infinity;
  for (let i = 0; i < n; i++) {
    proj[i] = px(i, 0) * v[0]! + px(i, 1) * v[1]! + px(i, 2) * v[2]!;
    if (fg[i]! > 0.5) {
      if (proj[i]! < pmin) pmin = proj[i]!;
      if (proj[i]! > pmax) pmax = proj[i]!;
    }
  }
  const pspan = pmax - pmin || 1;
  const outGray = new Float32Array(n);
  for (let i = 0; i < n; i++) outGray[i] = 0.55 * lum[i]! + 0.45 * Math.min(1, Math.max(0, (proj[i]! - pmin) / pspan));
  return outGray;
}

function sobel(g: Float32Array, W: number, H: number): Float32Array {
  const out = new Float32Array(W * H);
  const at = (x: number, y: number) => g[Math.min(H - 1, Math.max(0, y)) * W + Math.min(W - 1, Math.max(0, x))]!;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const gx = at(x + 1, y - 1) + 2 * at(x + 1, y) + at(x + 1, y + 1) - at(x - 1, y - 1) - 2 * at(x - 1, y) - at(x - 1, y + 1);
      const gy = at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1) - at(x - 1, y - 1) - 2 * at(x, y - 1) - at(x + 1, y - 1);
      out[y * W + x] = Math.hypot(gx, gy);
    }
  return out;
}

/**
 * 1 for subject pixels, 0 for background. Uses the alpha channel when the image has one; otherwise
 * flood-fills the background from the border, following gradual color changes.
 */
export function subjectMask(img: RGBAImage): Float32Array {
  const { width: W, height: H, data } = img;
  const mask = new Float32Array(W * H).fill(1);
  let transparent = 0;
  for (let i = 0; i < W * H; i++) if (data[i * 4 + 3]! < 250) transparent++;
  if (transparent > W * H * 0.02) {
    for (let i = 0; i < W * H; i++) mask[i] = data[i * 4 + 3]! / 255;
    return mask;
  }

  const border: number[] = [];
  for (let x = 0; x < W; x++) border.push(x, (H - 1) * W + x);
  for (let y = 0; y < H; y++) border.push(y * W, y * W + W - 1);
  const ref = [0, 1, 2].map((ch) => median(border.map((k) => data[k * 4 + ch]!))) as [number, number, number];
  const dist = (k: number, c: readonly number[]) => Math.hypot(data[k * 4]! - c[0]!, data[k * 4 + 1]! - c[1]!, data[k * 4 + 2]! - c[2]!);

  const seen = new Uint8Array(W * H);
  const stack: number[] = [];
  for (const k of border)
    if (!seen[k] && dist(k, ref) < 60) {
      seen[k] = 1;
      stack.push(k);
    }
  while (stack.length) {
    const k = stack.pop()!;
    mask[k] = 0;
    const x = k % W;
    const own = [data[k * 4]!, data[k * 4 + 1]!, data[k * 4 + 2]!];
    for (const nk of [x > 0 ? k - 1 : -1, x < W - 1 ? k + 1 : -1, k - W, k + W]) {
      if (nk < 0 || nk >= W * H || seen[nk]) continue;
      if (dist(nk, own) < 16 && dist(nk, ref) < 90) {
        seen[nk] = 1;
        stack.push(nk);
      }
    }
  }
  return mask;
}

function boxBlur(v: Float32Array, cols: number, rows: number): Float32Array {
  const out = new Float32Array(v.length);
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      let sum = 0;
      let count = 0;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const y = r + dy;
          const x = c + dx;
          if (y < 0 || y >= rows || x < 0 || x >= cols) continue;
          sum += v[y * cols + x]!;
          count++;
        }
      out[r * cols + c] = sum / count;
    }
  return out;
}

function median(v: number[]): number {
  const s = [...v].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)] ?? 0;
}

export interface LoadOptions {
  image: string;
  style?: PortraitStyle;
  columns?: number;
  login: string;
  cwd: string;
  fetch?: typeof fetch;
}

/** Loads the configured image (the GitHub avatar or a file in the repository) and converts it. */
export async function loadPortrait(o: LoadOptions): Promise<Portrait> {
  let bytes: Uint8Array;
  if (o.image === "avatar") {
    const res = await (o.fetch ?? fetch)(`https://github.com/${encodeURIComponent(o.login)}.png?size=400`, { redirect: "follow" });
    if (!res.ok) throw new Error(`avatar request failed with ${res.status}`);
    bytes = new Uint8Array(await res.arrayBuffer());
  } else {
    const root = resolve(o.cwd);
    const full = resolve(root, o.image);
    const rel = relative(root, full);
    if (isAbsolute(o.image) || rel.startsWith("..") || isAbsolute(rel)) throw new Error(`portrait image must be a path inside the repository, got ${o.image}`);
    bytes = new Uint8Array(await readFile(join(root, rel)));
  }
  const img = decodeImage(bytes);
  const style = o.style ?? "halftone";
  const columns = o.columns ?? DEFAULT_COLUMNS[style];
  const draw = style === "halftone" ? toHalftone : toAscii;
  return { style, rows: draw(img, { columns }), rowsLight: draw(img, { columns, ink: "light" }), source: o.image };
}

/** Rebuilds the portrait, falling back to the previous one when the image can't be read and its source is unchanged. */
export async function refreshPortrait(o: LoadOptions, previous: Portrait | undefined, warnings: string[]): Promise<Portrait | undefined> {
  const reusable = previous?.source === o.image && (previous.style ?? "ascii") === (o.style ?? "halftone") && previous.rows.length > 0 ? previous : undefined;
  try {
    return await loadPortrait(o);
  } catch (e) {
    warnings.push(`Could not build the portrait from ${o.image} (${(e as Error).message})${reusable ? "; using the last one" : ""}.`);
    return reusable;
  }
}

/** Number of dot sizes in a halftone portrait (level 0 is no dot). */
export const HALFTONE_LEVELS = 8;

/**
 * A halftone portrait: one digit per cell, 0 (no dot) to HALFTONE_LEVELS (largest dot), on a square grid.
 * Dot area tracks ink, so tone stays continuous where glyphs would quantize it.
 */
export function toHalftone(img: RGBAImage, o: Omit<AsciiOptions, "cellAspect">): string[] {
  const { cols, rows, ink, inside } = toneGrid(img, { ...o, cellAspect: 1 });
  const target = Float32Array.from(ink);
  const out: string[] = [];
  for (let r = 0; r < rows; r++) {
    let line = "";
    for (let c = 0; c < cols; c++) {
      const i = r * cols + c;
      if (!inside[i]) {
        line += "0";
        continue;
      }
      const want = Math.min(1, Math.max(0, target[i]!));
      const k = Math.round(want * HALFTONE_LEVELS);
      line += String(k);
      const err = want - k / HALFTONE_LEVELS;
      const spread = (dc: number, dr: number, w: number) => {
        const cc = c + dc;
        const rr = r + dr;
        if (cc < 0 || cc >= cols || rr >= rows) return;
        const j = rr * cols + cc;
        if (inside[j]) target[j] = target[j]! + err * w;
      };
      spread(1, 0, 7 / 16);
      spread(-1, 1, 3 / 16);
      spread(0, 1, 5 / 16);
      spread(1, 1, 1 / 16);
    }
    out.push(line);
  }
  while (out.length > 1 && /^0*$/.test(out[0]!)) out.shift();
  while (out.length > 1 && /^0*$/.test(out[out.length - 1]!)) out.pop();
  return out;
}
