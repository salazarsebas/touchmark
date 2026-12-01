import { cpSync, mkdirSync, rmSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dir, "..");
const dist = join(root, "dist");

rmSync(dist, { recursive: true, force: true });

const result = await Bun.build({
  entrypoints: [join(root, "src/main.ts")],
  target: "node",
  format: "esm",
  outdir: dist,
  naming: { entry: "index.js", asset: "[name]-[hash].[ext]" },
});

if (!result.success) {
  for (const log of result.logs) console.error(log);
  process.exit(1);
}

cpSync(join(root, "node_modules/harfbuzzjs/dist/harfbuzz.wasm"), join(dist, "harfbuzz.wasm"));
mkdirSync(join(dist, "fonts"), { recursive: true });
cpSync(join(root, "fonts"), join(dist, "fonts"), { recursive: true });
console.log(`built ${result.outputs.length} outputs into dist/`);
