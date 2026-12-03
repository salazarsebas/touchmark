import type { Config } from "../config/schema";
import { type Calendar, fetchCalendar } from "./calendar";
import { type Portrait, refreshPortrait } from "./portrait";
import { fetchFootprint, type Footprint } from "./footprint";
import { type GitHub, NotFoundError } from "./github";
import { fetchRepo, fetchUser } from "./metrics";
import { fetchPackage, type PackageStats } from "./registries";
import { fetchStack, type LangShare } from "./stack";
import type { RepoStats, UserStats } from "./types";
import { checkUrl } from "./urls";

export interface Snapshot {
  takenAt: string;
  user: UserStats;
  repos: Record<string, RepoStats>;
  packages: Record<string, PackageStats>;
  footprint: Footprint;
  stack: LangShare[];
  urls: Record<string, boolean>;
  /** Contribution calendar for the last year; absent in snapshots taken before v1.1. */
  calendar?: Calendar;
  /** ASCII portrait; present only when `portrait` is configured. */
  portrait?: Portrait;
}

export const packageKey = (p: { registry: string; name: string }) => `${p.registry}:${p.name}`;

export function trackedRepos(cfg: Config): string[] {
  const all = [...cfg.maintained, ...cfg.projects.flatMap((p) => (p.repo ? [p.repo] : []))];
  return [...new Map(all.map((r) => [r.toLowerCase(), r])).values()];
}

interface CollectOptions {
  previous?: Partial<Snapshot>;
  fetch?: typeof fetch;
  now?: Date;
  /** Repository checkout, used to read a portrait image from a path. */
  cwd?: string;
}

export async function collectSnapshot(cfg: Config, gh: GitHub, login: string, o: CollectOptions = {}): Promise<{ snapshot: Snapshot; warnings: string[] }> {
  const warnings: string[] = [];
  const prev = o.previous ?? {};
  const now = o.now ?? new Date();
  const fetchImpl = o.fetch ?? fetch;

  let user: UserStats;
  try {
    user = await fetchUser(gh, login, now);
  } catch (e) {
    if (!prev.user) throw new Error(`Could not read the GitHub profile for ${login}: ${(e as Error).message}`);
    warnings.push(`Could not refresh profile stats for ${login} (${(e as Error).message}); using the last snapshot.`);
    user = prev.user;
  }

  const repos: Record<string, RepoStats> = {};
  for (const name of trackedRepos(cfg)) {
    try {
      const stats = await fetchRepo(gh, name, login);
      repos[name] = stats;
      if (stats.fullName.toLowerCase() !== name.toLowerCase()) warnings.push(`Repository ${name} now lives at ${stats.fullName}; update touchmark.yml so links and history use the new name.`);
    } catch (e) {
      if (e instanceof NotFoundError) {
        warnings.push(`Repository ${name} was not found; its card is skipped. Check the name in touchmark.yml.`);
        continue;
      }
      const old = prev.repos?.[name];
      warnings.push(`Could not refresh ${name} (${(e as Error).message}); ${old ? "using the last snapshot" : "no previous data available"}.`);
      if (old) repos[name] = old;
    }
  }

  const packages: Record<string, PackageStats> = {};
  for (const ref of cfg.projects.flatMap((p) => p.packages)) {
    const key = packageKey(ref);
    try {
      packages[key] = await fetchPackage(ref, fetchImpl, now);
    } catch (e) {
      const old = prev.packages?.[key];
      warnings.push(`Could not refresh ${ref.registry} package ${ref.name} (${(e as Error).message}); ${old ? "using the last snapshot" : "no previous data available"}.`);
      if (old) packages[key] = old;
    }
  }

  let footprint: Footprint = prev.footprint ?? { top: [], totalRepos: 0 };
  try {
    footprint = await fetchFootprint(
      gh,
      login,
      { owners: cfg.exclude_owners, repos: [...trackedRepos(cfg), ...Object.values(repos).map((r) => r.fullName)], since: user.createdAt.slice(0, 10), until: now.toISOString().slice(0, 10) },
      cfg.footprint.pin,
      cfg.footprint.limit,
      fetchImpl,
    );
  } catch (e) {
    warnings.push(`Could not refresh the ecosystem footprint (${(e as Error).message}).`);
  }

  let stack: LangShare[] = prev.stack ?? [];
  try {
    stack = await fetchStack(gh, login, {
      include: cfg.stack.include,
      exclude: cfg.stack.exclude,
      limit: cfg.stack.limit,
      extraRepos: [...Object.values(repos).map((r) => r.fullName), ...footprint.top.map((f) => f.fullName)],
      onWarning: (w) => warnings.push(w),
    });
  } catch (e) {
    warnings.push(`Could not refresh the language stack (${(e as Error).message}).`);
  }

  let calendar: Calendar | undefined = prev.calendar;
  try {
    calendar = await fetchCalendar(gh, login);
  } catch (e) {
    warnings.push(`Could not refresh the contribution calendar (${(e as Error).message}).`);
  }

  const portrait = cfg.portrait ? await refreshPortrait({ ...cfg.portrait, login, cwd: o.cwd ?? process.cwd(), fetch: fetchImpl }, prev.portrait, warnings) : undefined;

  const urls: Record<string, boolean> = {};
  const toCheck = [...cfg.projects.flatMap((p) => (p.url ? [p.url] : [])), ...cfg.achievements.map((a) => a.evidence)];
  await Promise.all(
    [...new Set(toCheck)].map(async (u) => {
      urls[u] = await checkUrl(u, fetchImpl);
      if (!urls[u]) warnings.push(`${u} did not respond with 2xx/3xx.`);
    }),
  );

  return { snapshot: { takenAt: now.toISOString(), user, repos, packages, footprint, stack, urls, ...(calendar ? { calendar } : {}), ...(portrait ? { portrait } : {}) }, warnings };
}
