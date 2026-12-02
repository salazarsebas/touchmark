import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import * as hb from "harfbuzzjs";
import subsetFont from "subset-font";

export type FaceId = "sans-400" | "sans-500" | "sans-600" | "mono-400" | "mono-500";

const FILES: Record<FaceId, string> = {
  "sans-400": "Inter-Regular.ttf",
  "sans-500": "Inter-Medium.ttf",
  "sans-600": "Inter-SemiBold.ttf",
  "mono-400": "JetBrainsMono-Regular.ttf",
  "mono-500": "JetBrainsMono-Medium.ttf",
};

export const FAMILY = { sans: "tm-sans", mono: "tm-mono" } as const;

interface LoadedFace {
  data: Buffer;
  font: hb.Font;
  upem: number;
}

export function faceFamily(face: FaceId): string {
  return face.startsWith("mono") ? FAMILY.mono : FAMILY.sans;
}

export function faceWeight(face: FaceId): number {
  return Number(face.split("-")[1]);
}

/** Loads the bundled fonts once, measures text with HarfBuzz shaping and emits subset @font-face CSS. */
export class FontBook {
  private used = new Map<FaceId, Set<string>>();
  private cache = new Map<string, number>();

  private constructor(private faces: Record<FaceId, LoadedFace>) {}

  static async load(dir: URL = new URL("./fonts/", import.meta.url)): Promise<FontBook> {
    const faces = {} as Record<FaceId, LoadedFace>;
    for (const [id, file] of Object.entries(FILES) as [FaceId, string][]) {
      const data = readFileSync(fileURLToPath(new URL(file, dir)));
      const face = new hb.Face(new hb.Blob(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength)));
      faces[id] = { data, font: new hb.Font(face), upem: face.upem };
    }
    return new FontBook(faces);
  }

  measure(face: FaceId, size: number, text: string): number {
    const key = `${face}\u0000${text}`;
    let units = this.cache.get(key);
    if (units === undefined) {
      const f = this.faces[face];
      const buf = new hb.Buffer();
      buf.addText(text);
      buf.guessSegmentProperties();
      hb.shape(f.font, buf);
      const infos = buf.getGlyphInfos();
      // Glyph 0 is .notdef: the character is missing and the browser will draw it with a wider fallback font,
      // so count it as one em (full width) instead of the narrow .notdef box.
      units = buf.getGlyphPositions().reduce((sum, p, i) => sum + (infos[i]?.codepoint === 0 ? f.upem : p.xAdvance), 0) / f.upem;
      this.cache.set(key, units);
    }
    return units * size;
  }

  record(face: FaceId, text: string): void {
    let set = this.used.get(face);
    if (!set) this.used.set(face, (set = new Set()));
    for (const ch of text) set.add(ch);
    if (/\d/.test(text)) for (const d of "0123456789") set.add(d);
  }

  reset(): void {
    this.used.clear();
  }

  async css(): Promise<string> {
    const rules: string[] = [];
    for (const [face, chars] of this.used) {
      if (chars.size === 0) continue;
      const woff2 = await subsetFont(this.faces[face].data, [...chars].join(""), {
        targetFormat: "woff2",
        noHinting: true,
        keepFeatures: ["kern", "tnum"],
      });
      rules.push(
        `@font-face{font-family:"${faceFamily(face)}";font-weight:${faceWeight(face)};src:url(data:font/woff2;base64,${woff2.toString("base64")}) format("woff2")}`,
      );
    }
    return rules.join("");
  }
}
