import type { ComponentModel } from "../model/models";
import { esc } from "../render/svg";

const MARKER = /<!-- touchmark:([a-z0-9-]+) -->([\s\S]*?)<!-- \/touchmark -->/g;

export function buildBlock(m: ComponentModel, base: string): string {
  const picture =
    `<picture>\n` +
    `  <source media="(prefers-color-scheme: dark)" srcset="${base}/${m.key}-dark.svg">\n` +
    `  <img alt="${esc(m.alt)}" src="${base}/${m.key}-light.svg" width="830">\n` +
    `</picture>`;
  const linked = m.link ? `<a href="${esc(m.link)}">${picture}</a>` : picture;
  const sources = m.sources.map((s) => `<a href="${esc(s.url)}">${esc(s.label)}</a>`).join(" · ");
  return `<div align="center">\n${linked}\n${sources ? `<br><sub>Sources: ${sources}</sub>\n` : ""}</div>`;
}

export function buildBlocks(models: ComponentModel[], base: string): Record<string, string> {
  return Object.fromEntries(models.map((m) => [m.key, buildBlock(m, base)]));
}

export interface ApplyResult {
  text: string;
  changed: boolean;
  /** Generated components that have no marker in the README. */
  missing: string[];
  /** Markers in the README with no generated component. */
  unknown: string[];
}

export function applyBlocks(readme: string, blocks: Record<string, string>): ApplyResult {
  const used = new Set<string>();
  const unknown: string[] = [];
  const projectKeys = Object.keys(blocks).filter((k) => k.startsWith("project-"));
  const text = readme.replace(MARKER, (whole, key: string) => {
    let content: string | undefined;
    if (key === "projects" && projectKeys.length) {
      content = projectKeys.map((k) => blocks[k]).join("\n\n");
      for (const k of projectKeys) used.add(k);
    } else if (blocks[key]) {
      content = blocks[key];
      used.add(key);
    }
    if (content === undefined) {
      unknown.push(key);
      return whole;
    }
    return `<!-- touchmark:${key} -->\n${content}\n<!-- /touchmark -->`;
  });
  return { text, changed: text !== readme, missing: Object.keys(blocks).filter((k) => !used.has(k)), unknown };
}
