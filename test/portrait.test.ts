import { beforeAll, describe, expect, test } from "bun:test";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Resvg } from "@resvg/resvg-js";
import jpeg from "jpeg-js";
import { PNG } from "pngjs";
import { decodeImage, type RGBAImage } from "../src/data/image";
import { decolorize, loadPortrait, RAMP, refreshPortrait, subjectMask, toAscii, toHalftone } from "../src/data/portrait";
import { buildModels } from "../src/model/models";
import { buildBlock } from "../src/output/readme";
import { FontBook } from "../src/render/fonts";
import { renderComponent } from "../src/render/render";
import { fixtureConfig, fixtureHistory, fixtureSnapshot } from "./helpers/fixtures";

let book: FontBook;
beforeAll(async () => {
  book = await FontBook.load(new URL("../fonts/", import.meta.url));
});

/** A dark disk on a flat background, optionally transparent around the disk. */
function disk(size = 120, bg: [number, number, number, number] = [240, 236, 230, 255]): RGBAImage {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const inside = Math.hypot(x - size / 2, y - size / 2) < size * 0.3;
      // Shade the disk from dark (left) to mid gray (right), so it has tones to map.
      const v = Math.round(30 + (x / size) * 120);
      const px = inside ? [v, v, v, 255] : bg;
      data.set(px, (y * size + x) * 4);
    }
  return { width: size, height: size, data };
}

const pngBytes = (img: RGBAImage) => {
  const png = new PNG({ width: img.width, height: img.height });
  png.data = Buffer.from(img.data);
  return new Uint8Array(PNG.sync.write(png));
};

describe("decodeImage", () => {
  test("decodes PNG and JPEG by magic bytes", () => {
    const img = disk(40);
    const fromPng = decodeImage(pngBytes(img));
    expect([fromPng.width, fromPng.height]).toEqual([40, 40]);
    expect(fromPng.data[0]).toBe(240);
    const jpg = jpeg.encode({ width: 40, height: 40, data: Buffer.from(img.data) }, 95).data;
    const fromJpg = decodeImage(new Uint8Array(jpg));
    expect([fromJpg.width, fromJpg.height]).toEqual([40, 40]);
  });

  test("rejects other formats", () => {
    expect(() => decodeImage(new TextEncoder().encode("GIF89a........"))).toThrow(/PNG or JPEG/);
  });
});

describe("toAscii", () => {
  test("removes a flat background and keeps the subject", () => {
    const rows = toAscii(disk(), { columns: 40 });
    expect(rows.every((r) => r.length === 40)).toBe(true);
    // Corners are background.
    expect(rows[0]![0]).toBe(" ");
    expect(rows.at(-1)!.at(-1)).toBe(" ");
    // The subject is cropped to fill the grid, so the middle row spans most of it.
    const mid = rows[Math.floor(rows.length / 2)]!;
    expect(mid.trim().length).toBeGreaterThan(30);
    // The darker side of the disk uses denser characters than the lighter side.
    const density = (c: string) => RAMP.indexOf(c);
    expect(density(mid.trim()[2]!)).toBeGreaterThan(density(mid.trim().at(-3)!));
  });

  test("uses half as many rows as columns for a square subject, matching the character cell", () => {
    const rows = toAscii(disk(), { columns: 40 });
    expect(rows.length).toBeGreaterThanOrEqual(18);
    expect(rows.length).toBeLessThanOrEqual(22);
  });

  test("uses the alpha channel when the image is transparent", () => {
    const img = disk(80, [255, 0, 0, 0]);
    const mask = subjectMask(img);
    expect(mask[0]).toBe(0);
    expect(mask[40 * 80 + 40]).toBe(1);
    const rows = toAscii(img, { columns: 30 });
    expect(rows[0]![0]).toBe(" ");
    expect(rows.join("")).toMatch(/[#%@]/);
  });

  test("only emits characters from the ramp", () => {
    const rows = toAscii(disk(), { columns: 56 });
    expect(rows.join("").split("").every((c) => RAMP.includes(c))).toBe(true);
  });
});

describe("loadPortrait", () => {
  test("reads an image from inside the repository", async () => {
    const dir = mkdtempSync(join(tmpdir(), "tm-portrait-"));
    writeFileSync(join(dir, "me.png"), pngBytes(disk()));
    const p = await loadPortrait({ image: "me.png", columns: 32, login: "me", cwd: dir });
    expect(p.source).toBe("me.png");
    expect(p.rows[0]!.length).toBe(32);
  });

  test("refuses paths outside the repository", async () => {
    const dir = mkdtempSync(join(tmpdir(), "tm-portrait-"));
    await expect(loadPortrait({ image: "../secret.png", columns: 32, login: "me", cwd: dir })).rejects.toThrow(/inside the repository/);
    await expect(loadPortrait({ image: "/etc/passwd", columns: 32, login: "me", cwd: dir })).rejects.toThrow(/inside the repository/);
  });

  test("fetches the GitHub avatar for the profile owner", async () => {
    const seen: string[] = [];
    const f = (async (u: string | URL | Request) => {
      seen.push(String(u));
      return new Response(pngBytes(disk()), { status: 200 });
    }) as typeof fetch;
    const p = await loadPortrait({ image: "avatar", columns: 24, login: "octo-cat", cwd: "/", fetch: f });
    expect(seen).toEqual(["https://github.com/octo-cat.png?size=400"]);
    expect(p.source).toBe("avatar");
  });

  test("falls back to the previous portrait only when the source is unchanged", async () => {
    const failing = (async () => new Response("nope", { status: 502 })) as unknown as typeof fetch;
    const previous = { source: "avatar", style: "halftone" as const, rows: ["0880"] };
    const warnings: string[] = [];
    const kept = await refreshPortrait({ image: "avatar", columns: 24, login: "me", cwd: "/", fetch: failing }, previous, warnings);
    expect(kept).toEqual(previous);
    expect(warnings[0]).toMatch(/using the last one/);
    const dropped = await refreshPortrait({ image: "me.png", columns: 24, login: "me", cwd: "/nonexistent", fetch: failing }, previous, []);
    expect(dropped).toBeUndefined();
  });
});

describe("portrait models and rendering", () => {
  const rows = toAscii(disk(), { columns: 56 });
  const snap = () => ({ ...fixtureSnapshot(), portrait: { source: "avatar", rows } });

  test("config defaults to a halftone of the avatar, placed in the header", () => {
    const cfg = fixtureConfig("portrait: {}\n");
    expect(cfg.portrait).toEqual({ image: "avatar", style: "halftone", header: true });
    expect(fixtureConfig("portrait: { style: ascii, columns: 40 }\n").portrait).toMatchObject({ style: "ascii", columns: 40 });
    expect(() => fixtureConfig("portrait: { columns: 200 }\n")).toThrow();
  });

  test("puts the portrait in the header and builds a standalone card", () => {
    const { models } = buildModels(fixtureConfig("portrait: {}\n"), snap(), fixtureHistory(1));
    const header = models.find((m) => m.kind === "header")!;
    expect((header.data as { portrait?: string[] }).portrait).toEqual(rows);
    const card = models.find((m) => m.kind === "portrait")!;
    expect(card.key).toBe("portrait");
    expect(card.sources[0]!.url).toBe("https://github.com/salazarsebas");
    expect(buildBlock(card, "https://x")).toContain('width="400"');
    expect(buildBlock(header, "https://x")).toContain('width="830"');
  });

  test("header: false keeps the classic header", () => {
    const { models } = buildModels(fixtureConfig("portrait: { header: false }\n"), snap(), fixtureHistory(1));
    expect((models.find((m) => m.kind === "header")!.data as { portrait?: string[] }).portrait).toBeUndefined();
    expect(models.some((m) => m.kind === "portrait")).toBe(true);
  });

  test("no portrait config, no portrait", () => {
    const { models } = buildModels(fixtureConfig(), snap(), fixtureHistory(1));
    expect(models.some((m) => m.kind === "portrait")).toBe(false);
    expect((models[0]!.data as { portrait?: string[] }).portrait).toBeUndefined();
  });

  for (const theme of ["instrument", "specsheet"] as const)
    for (const mode of ["dark", "light"] as const)
      test(`${theme} ${mode}: header and card render, stay small and animate with a reduced-motion fallback`, async () => {
        const { models } = buildModels(fixtureConfig("portrait: {}\n"), snap(), fixtureHistory(1));
        for (const m of models.filter((x) => x.kind === "header" || x.kind === "portrait")) {
          const svg = await renderComponent(m, { theme, mode, accent: "blue", animations: true, book, snapshotDate: "2026-12-01" });
          expect(svg.length).toBeLessThan(60_000);
          expect(svg).toContain("tm-pr");
          expect(svg).toMatch(/prefers-reduced-motion: reduce\)\{[^}]*\.tm-pr/);
          expect(svg).toContain("font-variant-ligatures:none");
          expect(() => new Resvg(svg).render()).not.toThrow();
        }
      });

  test("animations off draws the portrait without motion", async () => {
    const { models } = buildModels(fixtureConfig("portrait: {}\n"), snap(), fixtureHistory(1));
    const svg = await renderComponent(models.find((m) => m.kind === "portrait")!, { theme: "instrument", mode: "dark", accent: "blue", animations: false, book, snapshotDate: "2026-12-01" });
    expect(svg).not.toContain("tm-pr");
    expect(svg).not.toContain("tm-scan");
    expect(svg).toContain("@");
  });
});

describe("halftone and ink direction", () => {
  test("light ink marks bright areas and dark ink marks shadow", () => {
    // Left half dark, right half light, on a transparent background so the whole square is the subject.
    const size = 64;
    const data = new Uint8Array(size * size * 4);
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const inside = x > 4 && x < size - 4 && y > 4 && y < size - 4;
        const v = x < size / 2 ? 30 : 230;
        data.set(inside ? [v, v, v, 255] : [0, 0, 0, 0], (y * size + x) * 4);
      }
    const img = { width: size, height: size, data };
    const level = (row: string, at: number) => Number(row[at]);
    const dark = toHalftone(img, { columns: 20 });
    const light = toHalftone(img, { columns: 20, ink: "light" });
    const mid = Math.floor(dark.length / 2);
    expect(level(dark[mid]!, 4)).toBeGreaterThan(level(dark[mid]!, 15));
    expect(level(light[mid]!, 15)).toBeGreaterThan(level(light[mid]!, 4));
    expect(dark.every((r) => /^[0-8]+$/.test(r))).toBe(true);
  });

  test("decolorize separates colors of equal luminance", () => {
    // Orange and gray with nearly the same luminance; plain luminance would merge them.
    const data = new Uint8Array(2 * 1 * 4);
    data.set([230, 120, 40, 255], 0);
    data.set([134, 134, 134, 255], 4);
    const g = decolorize({ width: 2, height: 1, data }, new Float32Array([1, 1]));
    expect(Math.abs(g[0]! - g[1]!)).toBeGreaterThan(0.15);
  });

  test("loadPortrait builds both ink variants in the configured style", async () => {
    const dir = mkdtempSync(join(tmpdir(), "tm-portrait-"));
    writeFileSync(join(dir, "me.png"), pngBytes(disk()));
    const ht = await loadPortrait({ image: "me.png", login: "me", cwd: dir });
    expect(ht.style).toBe("halftone");
    expect(ht.rows[0]!.length).toBe(64);
    expect(ht.rowsLight).toBeDefined();
    const ascii = await loadPortrait({ image: "me.png", style: "ascii", login: "me", cwd: dir });
    expect(ascii.rows[0]!.length).toBe(56);
  });

  test("dark cards draw the light-ink halftone as dot paths", async () => {
    const snap = { ...fixtureSnapshot(), portrait: { source: "avatar", style: "halftone" as const, rows: ["0123", "8765"], rowsLight: ["8888", "8888"] } };
    const { models } = buildModels(fixtureConfig("portrait: {}\n"), snap, fixtureHistory(1));
    const header = models.find((m) => m.kind === "header")!;
    const dark = await renderComponent(header, { theme: "folio", mode: "dark", accent: "mono", animations: true, book, snapshotDate: "2026-12-01" });
    const light = await renderComponent(header, { theme: "folio", mode: "light", accent: "mono", animations: true, book, snapshotDate: "2026-12-01" });
    expect(dark).toContain('stroke-linecap="round"');
    expect((dark.match(/h0/g) ?? []).length).toBe(8);
    expect((light.match(/h0/g) ?? []).length).toBe(7);
    expect(dark).toMatch(/prefers-reduced-motion: reduce\)\{\.tm-ht/);
    expect(() => new Resvg(dark).render()).not.toThrow();
  });
});
