import { describe, expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dir, "..");

describe("build", () => {
  test("produces a node-runnable bundle with wasm and fonts", () => {
    const build = Bun.spawnSync(["bun", "run", "build"], { cwd: root });
    expect(build.exitCode).toBe(0);
    expect(existsSync(join(root, "dist/index.js"))).toBe(true);
    expect(existsSync(join(root, "dist/harfbuzz.wasm"))).toBe(true);
    expect(existsSync(join(root, "dist/fonts/Inter-Medium.ttf"))).toBe(true);

    const run = Bun.spawnSync(["node", join(root, "dist/index.js"), "--self-check"], { cwd: "/" });
    expect(run.stderr.toString()).toBe("");
    expect(run.exitCode).toBe(0);
    expect(run.stdout.toString()).toContain("touchmark self-check ok");
  }, 60_000);
});
