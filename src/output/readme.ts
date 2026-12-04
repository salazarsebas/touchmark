import type { ComponentModel } from "../model/models";
import { esc } from "../render/svg";

// The body may not contain another opening marker, so an unclosed marker can never swallow the next block.
const MARKER = /<!-- touchmark:([a-z0-9-]+) -->((?:(?!<!-- touchmark:)[\s\S])*?)<!-- \/touchmark -->/g;
const ANY_OPEN = /<!-- touchmark:[^>]*?-->/g;
const VALID_OPEN = /^<!-- touchmark:([a-z0-9-]+) -->$/;

export function buildBlock(m: ComponentModel, base: string): string {
  const picture =
    `<picture>\n` +
    `  <source media="(prefers-color-scheme: dark)" srcset="${base}/${m.key}-dark.svg">\n` +
    `  <img alt="${esc(m.alt)}" src="${base}/${m.key}-light.svg" width="${m.width ?? 830}">\n` +
    `</picture>`;
  const linked = m.link ? `<a href="${esc(m.link)}">${picture}</a>` : picture;
  const sources = m.sources.map((s) => `<a href="${esc(s.url)}">${esc(s.label)}</a>`).join(" · ");
  return `<div align="center">\n${linked}\n${sources ? `<p><sub>Sources: ${sources}</sub></p>\n` : ""}</div>`;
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
  /** Opening markers with no matching closing marker. */
  unclosed: string[];
  /** Comments that look like markers but use unsupported syntax. */
  invalid: string[];
  /** Whether the README contains any touchmark marker at all. */
  hasMarkers: boolean;
}

export function applyBlocks(readme: string, blocks: Record<string, string>): ApplyResult {
  const used = new Set<string>();
  const unknown: string[] = [];
  const explicit = new Set([...readme.matchAll(/<!-- touchmark:(project-[a-z0-9-]+) -->/g)].map((m) => m[1]!));
  const projectKeys = Object.keys(blocks).filter((k) => k.startsWith("project-") && !explicit.has(k));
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
  const opens = readme.match(ANY_OPEN) ?? [];
  const invalid = opens.filter((m) => !VALID_OPEN.test(m));
  const closed = new Set([...readme.matchAll(MARKER)].map((m) => m.index));
  const unclosed = [...readme.matchAll(/<!-- touchmark:([a-z0-9-]+) -->/g)].filter((m) => !closed.has(m.index)).map((m) => m[1]!);
  return { text, changed: text !== readme, missing: Object.keys(blocks).filter((k) => !used.has(k)), unknown, unclosed, invalid, hasMarkers: opens.length > 0 };
}
