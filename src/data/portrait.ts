import { readFile } from "node:fs/promises";
import { isAbsolute, join, relative, resolve } from "node:path";
import { decodeImage, type RGBAImage } from "./image";

/** Sparse to dense. The leading space keeps the background empty. */
export const RAMP = " .:-=+*#%@";

/** Character width divided by line height for the portrait grid (JetBrains Mono at 0.6em advance, 1.2 line height). */
export const CELL_ASPECT = 0.5;

export interface Portrait {
  rows: string[];
  /** Where the image came from: "avatar" or a repository path. */
  source: string;
}

export interface AsciiOptions {
  columns: number;
  cellAspect?: number;
}

/** Converts an image to rows of ASCII, isolating the subject from a plain or transparent background. */
export function toAscii(img: RGBAImage, o: AsciiOptions): string[] {
  const { width: W, height: H, data } = img;
  const lum = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) {
    const a = data[i * 4 + 3]! / 255;
    const l = (0.2126 * data[i * 4]! + 0.7152 * data[i * 4 + 1]! + 0.0722 * data[i * 4 + 2]!) / 255;
    lum[i] = l * a + (1 - a); // composite transparent pixels onto white
  }
  const fg = subjectMask(img);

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

  const cols = o.columns;
  const rows = Math.max(1, Math.round(((cols * ch) / cw) * (o.cellAspect ?? CELL_ASPECT)));
  const cellL = new Float32Array(cols * rows);
  const cellA = new Float32Array(cols * rows);
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const sx0 = x0 + Math.floor((c * cw) / cols);
      const sx1 = Math.max(sx0 + 1, x0 + Math.floor(((c + 1) * cw) / cols));
      const sy0 = y0 + Math.floor((r * ch) / rows);
      const sy1 = Math.max(sy0 + 1, y0 + Math.floor(((r + 1) * ch) / rows));
      let sumL = 0;
      let sumA = 0;
      let count = 0;
      for (let y = sy0; y < sy1; y++)
        for (let x = sx0; x < sx1; x++) {
          const k = y * W + x;
          sumL += lum[k]! * fg[k]!;
          sumA += fg[k]!;
          count++;
        }
      cellA[r * cols + c] = sumA / count;
      cellL[r * cols + c] = sumA > 0 ? sumL / sumA : 1;
    }

  // Local contrast: push each cell away from its neighborhood mean, so features survive the downsampling.
  const blurred = boxBlur(boxBlur(cellL, cols, rows), cols, rows);
  for (let i = 0; i < cellL.length; i++) if (cellA[i]! > 0) cellL[i] = cellL[i]! + 0.9 * (cellL[i]! - blurred[i]!);

  // Stretch the subject's own tonal range, so a flat photo still gets highlights and shadows.
  const tones = [...cellL.filter((_, i) => cellA[i]! > 0.5)].sort((a, b) => a - b);
  const lo = tones.length ? tones[Math.floor(tones.length * 0.02)]! : 0;
  const hi = tones.length ? tones[Math.floor(tones.length * 0.98)]! : 1;
  const span = Math.max(0.08, hi - lo);

  const out: string[] = [];
  for (let r = 0; r < rows; r++) {
    let line = "";
    for (let c = 0; c < cols; c++) {
      const a = cellA[r * cols + c]!;
      if (a < 0.35) {
        line += " ";
        continue;
      }
      const t = Math.min(1, Math.max(0, (cellL[r * cols + c]! - lo) / span)) ** 1.15;
      const dark = (1 - t) * a;
      line += dark < 0.05 ? " " : RAMP[Math.min(RAMP.length - 1, 1 + Math.floor(dark * (RAMP.length - 1)))]!;
    }
    out.push(line);
  }
  while (out.length > 1 && !out[0]!.trim()) out.shift();
  while (out.length > 1 && !out[out.length - 1]!.trim()) out.pop();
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
  columns: number;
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
  return { rows: toAscii(decodeImage(bytes), { columns: o.columns }), source: o.image };
}

/** Rebuilds the portrait, falling back to the previous one when the image can't be read and its source is unchanged. */
export async function refreshPortrait(o: LoadOptions, previous: Portrait | undefined, warnings: string[]): Promise<Portrait | undefined> {
  const reusable = previous?.source === o.image && previous.rows.length > 0 ? previous : undefined;
  try {
    return await loadPortrait(o);
  } catch (e) {
    warnings.push(`Could not build the portrait from ${o.image} (${(e as Error).message})${reusable ? "; using the last one" : ""}.`);
    return reusable;
  }
}
