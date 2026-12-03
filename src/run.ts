import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import * as core from "@actions/core";
import { loadConfig } from "./config/load";
import { GitHub } from "./data/github";
import { collectSnapshot, type Snapshot } from "./data/snapshot";
import { appendSnapshot, type History } from "./history/history";
import { buildModels, historyExtras } from "./model/models";
import { commitFile, OUTPUT_DIR, publishFiles, readBranchFile } from "./output/branch";
import { applyBlocks, buildBlocks } from "./output/readme";
import { FontBook } from "./render/fonts";
import { renderComponent } from "./render/render";

export interface RunOptions {
  inputs?: Partial<Record<"config" | "output_branch" | "readme" | "token", string>>;
  env?: Record<string, string | undefined>;
  fetch?: typeof fetch;
  now?: Date;
  fonts?: URL;
}

export interface RunResult {
  components: string[];
  warnings: string[];
  readmeChanged: boolean;
  published: boolean;
}

/** Reads an action input. Inside Actions, action.yml defaults are always injected, so an empty value means "explicitly empty". */
function input(o: RunOptions, name: "config" | "output_branch" | "readme" | "token", fallback: string): string {
  if (o.inputs) return o.inputs[name] ?? fallback;
  const v = core.getInput(name);
  return name === "readme" ? v : v || fallback;
}

export async function run(o: RunOptions = {}): Promise<RunResult> {
  const env = o.env ?? process.env;
  const cwd = env.GITHUB_WORKSPACE ?? process.cwd();
  const repo = env.GITHUB_REPOSITORY ?? "";
  const login = env.GITHUB_REPOSITORY_OWNER ?? repo.split("/")[0] ?? "";
  const branch = input(o, "output_branch", "touchmark");
  const readmePath = input(o, "readme", "README.md");
  const token = input(o, "token", "");
  if (!login || !repo) throw new Error("GITHUB_REPOSITORY is not set; Touchmark must run inside GitHub Actions.");
  if (!token) throw new Error("No token available. Pass `token: ${{ secrets.GITHUB_TOKEN }}` to the action.");

  core.setSecret(Buffer.from(`x-access-token:${token}`).toString("base64"));
  const cfg = loadConfig(join(cwd, input(o, "config", "touchmark.yml")));
  const gh = new GitHub(token, o.fetch ? { fetch: o.fetch } : {});

  const history = JSON.parse((await readBranchFile(cwd, branch, `${OUTPUT_DIR}/history.json`, token)) ?? "[]") as History;
  const previous = JSON.parse((await readBranchFile(cwd, branch, `${OUTPUT_DIR}/snapshot.json`, token)) ?? "null") as Snapshot | null;

  const { snapshot, warnings } = await collectSnapshot(cfg, gh, login, { ...(previous ? { previous } : {}), ...(o.fetch ? { fetch: o.fetch } : {}), ...(o.now ? { now: o.now } : {}), cwd });
  const nextHistory = appendSnapshot(history, snapshot, historyExtras(cfg, snapshot));
  const built = buildModels(cfg, snapshot, nextHistory);
  warnings.push(...built.warnings);

  const book = await FontBook.load(o.fonts);
  const files: Record<string, string> = {};
  const snapshotDate = snapshot.takenAt.slice(0, 10);
  for (const m of built.models)
    for (const mode of ["dark", "light"] as const)
      files[`${m.key}-${mode}.svg`] = await renderComponent(m, { theme: cfg.theme, mode, accent: cfg.accent, animations: cfg.animations, book, snapshotDate });
  files["history.json"] = `${JSON.stringify(nextHistory)}\n`;
  files["snapshot.json"] = `${JSON.stringify(snapshot)}\n`;

  const published = await publishFiles({ branch, files, message: `chore: update touchmark cards ${snapshotDate}`, cwd, token });

  let readmeChanged = false;
  if (readmePath) {
    const full = join(cwd, readmePath);
    let current: string | null = null;
    try {
      current = readFileSync(full, "utf8");
    } catch {
      warnings.push(`README not found at ${readmePath}; skipping README update.`);
    }
    if (current !== null) {
      const base = `https://raw.githubusercontent.com/${repo}/${branch}/${OUTPUT_DIR}`;
      const r = applyBlocks(current, buildBlocks(built.models, base));
      if (!r.hasMarkers) warnings.push(`${readmePath} has no touchmark markers, so it was left unchanged. Add <!-- touchmark:header --><!-- /touchmark --> where a card should appear.`);
      if (r.unknown.length) warnings.push(`README has markers for unknown components: ${r.unknown.join(", ")}.`);
      if (r.unclosed.length) warnings.push(`README markers without a closing <!-- /touchmark -->: ${r.unclosed.join(", ")}. They were left untouched.`);
      if (r.invalid.length) warnings.push(`README markers with unsupported syntax: ${r.invalid.join(", ")}. Use lowercase names with dashes, for example <!-- touchmark:project-cougr -->.`);
      if (r.missing.length) core.info(`Components without a README marker: ${r.missing.join(", ")}. Add <!-- touchmark:<name> --><!-- /touchmark --> to place them.`);
      const onBranch = env.GITHUB_REF_TYPE === "branch" && env.GITHUB_EVENT_NAME !== "pull_request" && env.GITHUB_EVENT_NAME !== "pull_request_target";
      if (r.changed && !onBranch) {
        warnings.push(`README changes are only committed on branch runs (schedule, push or workflow_dispatch); this was a ${env.GITHUB_EVENT_NAME ?? "unknown"} run on ${env.GITHUB_REF_NAME ?? "an unknown ref"}. Cards were still published.`);
      } else if (r.changed) {
        writeFileSync(full, r.text);
        commitFile(cwd, readmePath, "docs: update touchmark cards in readme", env.GITHUB_REF_NAME ?? "main", token);
        readmeChanged = true;
      }
    }
  }

  for (const w of warnings) core.warning(w);
  return { components: built.models.map((m) => m.key), warnings, readmeChanged, published };
}
