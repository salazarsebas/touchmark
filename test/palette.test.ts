import { describe, expect, test } from "bun:test";
import { ACCENTS, THEMES } from "../src/config/schema";
import { contrast, tokens } from "../src/render/palette";

describe("palette", () => {
  for (const theme of THEMES)
    for (const mode of ["dark", "light"] as const)
      for (const accent of ACCENTS)
        test(`${theme}/${mode}/${accent} meets WCAG AA`, () => {
          const t = tokens(theme, mode, accent);
          for (const surface of [t.bg, t.surface]) {
            expect(contrast(t.accent, surface)).toBeGreaterThanOrEqual(4.5);
            expect(contrast(t.text, surface)).toBeGreaterThanOrEqual(4.5);
            expect(contrast(t.muted, surface)).toBeGreaterThanOrEqual(4.5);
            expect(contrast(t.positive, surface)).toBeGreaterThanOrEqual(4.5);
          }
        });

  test("blue light accent is the brand blue", () => {
    expect(tokens("instrument", "light", "blue").accent).toBe("#004D98");
  });

  test("contrast of black on white is 21", () => {
    expect(contrast("#000000", "#ffffff")).toBeCloseTo(21, 5);
  });
});
