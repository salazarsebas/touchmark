import { beforeAll, describe, expect, test } from "bun:test";
import { Resvg } from "@resvg/resvg-js";
import { THEMES } from "../src/config/schema";
import { FontBook } from "../src/render/fonts";
import { tokens } from "../src/render/palette";
import { sparkline } from "../src/render/sparkline";
import { getTheme } from "../src/render/themes";

let book: FontBook;
beforeAll(async () => {
  book = await FontBook.load(new URL("../fonts/", import.meta.url));
});

describe("themes", () => {
  for (const name of THEMES)
    for (const mode of ["dark", "light"] as const)
      test(`${name}/${mode} frame renders`, async () => {
        const theme = getTheme(name, book);
        const t = tokens(name, mode, "blue");
        const body = theme.eyebrow({ x: theme.padding, y: 40, t, text: "PRJ-02 · RUST", verified: true }) +
          theme.metric({ x: theme.padding, y: 70, w: 180, t, label: "FORKS", value: "157", delta: "▲ 12 · 30d", first: true });
        const svg = theme.frame({ width: 830, height: 200, t, body, title: "Test", desc: "Test card", footer: { left: "SRC api.github.com", right: "SNAPSHOT 2026-12-01 UTC" } });
        expect(svg.startsWith("<svg")).toBe(true);
        expect(svg).toContain(">Test</title>");
        const png = new Resvg(svg).render().asPng();
        expect(png.length).toBeGreaterThan(1000);
      });
});

describe("sparkline", () => {
  test("empty for fewer than 2 values", () => {
    expect(sparkline({ values: [3], w: 200, h: 40, color: "#fff", animate: true, id: "s" })).toBe("");
  });

  test("animated sparkline honours reduced motion", () => {
    const s = sparkline({ values: [1, 3, 2, 5], w: 200, h: 40, color: "#fff", animate: true, id: "s" });
    expect(s).toContain("prefers-reduced-motion");
    expect(s).toContain("@keyframes");
  });

  test("animated sparkline is fully visible when CSS animation does not run", () => {
    const s = sparkline({ values: [1, 3, 2, 5], w: 200, h: 40, color: "#fff", animate: true, id: "s" });
    expect(s).not.toMatch(/\.s-(area|dot)\{[^}]*opacity:0/);
    expect(s).not.toMatch(/\.s-line\{[^}]*stroke-dashoffset:1/);
    expect(s).toContain("backwards");
  });

  test("specsheet drops the delta when it would collide with a long value", () => {
    const theme = getTheme("specsheet", book);
    const t = tokens("specsheet", "dark", "blue");
    const out = theme.metric({ x: 0, y: 0, w: 180, t, label: "DOWNLOADS", value: "1,182,000", delta: "▲ 12,634 · 30d" });
    expect(out).not.toContain("12,634");
    const fits = theme.metric({ x: 0, y: 0, w: 180, t, label: "FORKS", value: "426", delta: "▲ 39 · 30d" });
    expect(fits).toContain("▲ 39 · 30d");
  });

  test("static sparkline has no keyframes", () => {
    const s = sparkline({ values: [1, 3, 2, 5], w: 200, h: 40, color: "#fff", animate: false, id: "s" });
    expect(s).not.toContain("@keyframes");
    expect(s).toContain("<polyline");
  });

  test("flat series draws a horizontal line", () => {
    const s = sparkline({ values: [4, 4, 4], w: 100, h: 40, color: "#fff", animate: false, id: "s" });
    expect(s).toMatch(/points="0,20(\.0+)? 50,20(\.0+)? 100,20(\.0+)?"/);
  });
});
