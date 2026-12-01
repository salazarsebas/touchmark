import { beforeAll, describe, expect, test } from "bun:test";
import { FontBook } from "../src/render/fonts";
import { fitText, wrapText } from "../src/render/text";

let book: FontBook;
beforeAll(async () => {
  book = await FontBook.load(new URL("../fonts/", import.meta.url));
});

describe("FontBook", () => {
  test("measures with harfbuzz shaping", () => {
    expect(book.measure("sans-500", 26, "Cougr 2,148")).toBeCloseTo(149.35, 0);
  });

  test("css embeds only recorded faces as small woff2", async () => {
    book.reset();
    book.record("sans-600", "Cougr");
    const css = await book.css();
    expect(css).toContain('font-family:"tm-sans"');
    expect(css).toContain("font-weight:600");
    expect(css).toContain("format(\"woff2\")");
    expect(css).not.toContain('"tm-mono"');
    expect(css.length).toBeLessThan(8 * 1024);
  });

  test("css is empty when nothing was recorded", async () => {
    book.reset();
    expect(await book.css()).toBe("");
  });
});

describe("text fitting", () => {
  test("fitText keeps text that fits", () => {
    expect(fitText(book, "sans-600", 28, "Cougr", 400)).toBe("Cougr");
  });

  test("fitText ellipsizes to the width", () => {
    const long = "A very long project name that cannot possibly fit in the available width";
    const out = fitText(book, "sans-600", 28, long, 300);
    expect(out.endsWith("…")).toBe(true);
    expect(book.measure("sans-600", 28, out)).toBeLessThanOrEqual(300);
  });

  test("wrapText respects maxLines and ellipsizes the last line", () => {
    const desc = "ECS framework for fully on-chain games with ZK proof flows, commit-reveal, account abstraction, deterministic replays, sessions, and a lot of other carefully engineered primitives for builders.".repeat(1);
    expect(desc.length).toBeGreaterThan(180);
    const lines = wrapText(book, "sans-400", 13, desc, 420, 2);
    expect(lines.length).toBe(2);
    expect(lines[1]!.endsWith("…")).toBe(true);
    for (const l of lines) expect(book.measure("sans-400", 13, l)).toBeLessThanOrEqual(420);
  });

  test("wrapText returns a single line for short text", () => {
    expect(wrapText(book, "sans-400", 13, "Short.", 420, 2)).toEqual(["Short."]);
  });

  test("wrapText breaks a single overlong word", () => {
    const lines = wrapText(book, "mono-400", 12, "x".repeat(400), 200, 2);
    expect(lines.length).toBe(2);
    for (const l of lines) expect(book.measure("mono-400", 12, l)).toBeLessThanOrEqual(200);
  });
});
