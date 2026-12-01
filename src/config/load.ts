import { readFileSync } from "node:fs";
import { parse } from "yaml";
import { configSchema, type Config } from "./schema";

export class ConfigError extends Error {
  override name = "ConfigError";
}

function slug(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

export function parseConfig(source: string): Config {
  let raw: unknown;
  try {
    raw = parse(source);
  } catch (e) {
    throw new ConfigError(`touchmark config is not valid YAML: ${(e as Error).message}`);
  }
  const result = configSchema.safeParse(raw);
  if (!result.success) {
    const lines = result.error.issues.map((i) => `  ${i.path.join(".") || "(root)"}: ${i.message}`);
    throw new ConfigError(`touchmark config has ${lines.length} problem(s):\n${lines.join("\n")}`);
  }
  const parsed = result.data;
  const problems: string[] = [];

  const projects = parsed.projects.map((p) => ({ ...p, id: p.id ?? slug(p.repo ? p.repo.split("/")[1]! : p.name!) }));
  const seen = new Set<string>();
  for (const [i, p] of projects.entries()) {
    if (seen.has(p.id)) problems.push(`  projects.${i}.id: duplicate project id "${p.id}"; set a unique \`id\``);
    seen.add(p.id);
  }

  const achievementIds = new Set(parsed.achievements.map((a) => a.id));
  for (const [i, p] of projects.entries()) {
    for (const ref of p.achievements) {
      if (!achievementIds.has(ref)) problems.push(`  projects.${i}.achievements: unknown achievement id "${ref}"`);
    }
  }

  if (problems.length) throw new ConfigError(`touchmark config has ${problems.length} problem(s):\n${problems.join("\n")}`);
  return { ...parsed, projects };
}

export function loadConfig(path: string): Config {
  let text: string;
  try {
    text = readFileSync(path, "utf8");
  } catch {
    throw new ConfigError(`touchmark config not found at ${path}`);
  }
  return parseConfig(text);
}
