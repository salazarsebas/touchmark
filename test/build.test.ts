import { describe, expect, test } from "bun:test";
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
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

  test("the bundle is portable: no machine paths, runs from another directory without node_modules", () => {
    const build = Bun.spawnSync(["bun", "run", "build"], { cwd: root });
    expect(build.exitCode).toBe(0);
    const bundle = readFileSync(join(root, "dist/index.js"), "utf8");
    expect(bundle).not.toContain(root);
    const elsewhere = mkdtempSync(join(tmpdir(), "tm-dist-"));
    try {
      cpSync(join(root, "dist"), join(elsewhere, "dist"), { recursive: true });
      const run = Bun.spawnSync(["node", join(elsewhere, "dist/index.js"), "--self-check"], { cwd: elsewhere });
      expect(run.stderr.toString()).toBe("");
      expect(run.stdout.toString()).toContain("touchmark self-check ok");
    } finally {
      rmSync(elsewhere, { recursive: true, force: true });
    }
  }, 60_000);
});
