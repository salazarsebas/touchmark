import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

export const fontsDir = new URL("./fonts/", import.meta.url);

async function selfCheck(): Promise<void> {
  const font = fileURLToPath(new URL("Inter-Medium.ttf", fontsDir));
  if (!existsSync(font)) throw new Error(`missing bundled font: ${font}`);
  const hb = await import("harfbuzzjs");
  const { readFileSync } = await import("node:fs");
  const data = readFileSync(font);
  const face = new hb.Face(new hb.Blob(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength)));
  if (face.upem <= 0) throw new Error("harfbuzz failed to load the font");
  console.log("touchmark self-check ok");
}

if (process.argv.includes("--self-check")) {
  await selfCheck();
}
