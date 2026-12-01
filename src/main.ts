import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import * as core from "@actions/core";
import { run } from "./run";

export const fontsDir = new URL("./fonts/", import.meta.url);

async function selfCheck(): Promise<void> {
  const font = fileURLToPath(new URL("Inter-Medium.ttf", fontsDir));
  if (!existsSync(font)) throw new Error(`missing bundled font: ${font}`);
  const { FontBook } = await import("./render/fonts");
  const book = await FontBook.load(fontsDir);
  book.record("sans-500", "ok");
  if (!(await book.css()).includes("woff2")) throw new Error("font subsetting failed");
  console.log("touchmark self-check ok");
}

async function main(): Promise<void> {
  if (process.argv.includes("--self-check")) return selfCheck();
  try {
    const result = await run({ fonts: fontsDir });
    await core.summary
      .addHeading("Touchmark", 2)
      .addTable([
        [{ data: "Component", header: true }, { data: "Files", header: true }],
        ...result.components.map((c) => [c, `${c}-dark.svg, ${c}-light.svg`]),
      ])
      .addRaw(result.warnings.length ? `\n\n**Warnings**\n\n${result.warnings.map((w) => `- ${w}`).join("\n")}\n` : "\n\nNo warnings.\n")
      .write()
      .catch(() => undefined);
    core.info(`Rendered ${result.components.length} components; output ${result.published ? "updated" : "unchanged"}; README ${result.readmeChanged ? "updated" : "unchanged"}.`);
  } catch (e) {
    core.setFailed((e as Error).message);
  }
}

await main();
