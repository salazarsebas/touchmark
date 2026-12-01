import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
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

// Bun inlines require.resolve() and __dirname as absolute paths from the build machine.
// Rewrite them relative to the bundle so dist/ works on any runner without node_modules.
const entry = join(dist, "index.js");
let code = readFileSync(entry, "utf8");
const modules = join(root, "node_modules");
code = code.replaceAll(`__require.resolve("${modules}/harfbuzzjs/dist/harfbuzz-subset.wasm")`, `(import.meta.dirname + "/harfbuzz-subset.wasm")`);
code = code.replaceAll(`"${modules}/wawoff2/build"`, "import.meta.dirname");
if (code.includes(root)) {
  const at = code.indexOf(root);
  console.error(`dist/index.js still contains a machine path: ${code.slice(at - 80, at + 120)}`);
  process.exit(1);
}
writeFileSync(entry, code);
for (const f of readdirSync(dist)) if (/^harfbuzz-subset-.+\.wasm$/.test(f)) rmSync(join(dist, f)); // superseded by the copy below

cpSync(join(root, "node_modules/harfbuzzjs/dist/harfbuzz.wasm"), join(dist, "harfbuzz.wasm"));
cpSync(join(root, "node_modules/harfbuzzjs/dist/harfbuzz-subset.wasm"), join(dist, "harfbuzz-subset.wasm"));
mkdirSync(join(dist, "fonts"), { recursive: true });
cpSync(join(root, "fonts"), join(dist, "fonts"), { recursive: true });
console.log(`built ${result.outputs.length} outputs into dist/`);
