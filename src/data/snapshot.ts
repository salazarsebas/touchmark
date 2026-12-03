import type { Config } from "../config/schema";
import { type Calendar, fetchCalendar } from "./calendar";
import { type Portrait, refreshPortrait } from "./portrait";
import { fetchMaintenance } from "./maintenance";
import { fetchPerson, type Person } from "./people";
import { type Focus, fetchFocus } from "./focus";
import { fetchNotable, type NotablePr } from "./notable";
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
  /** Avatars for the people listed in project `team` fields. */
  people?: Record<string, Person>;
  /** Public work by repository over the last 90 days. */
  focus?: Focus;
  /** Pull requests listed under `notable`, in config order. */
  notable?: NotablePr[];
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
      if (cfg.maintained.some((m) => m.toLowerCase() === name.toLowerCase())) {
        try {
          stats.maintenance = await fetchMaintenance(gh, stats.fullName, login, now);
        } catch (e) {
          warnings.push(`Could not read merged pull requests for ${name} (${(e as Error).message}).`);
          const old = prev.repos?.[name]?.maintenance;
          if (old) stats.maintenance = old;
        }
      }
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
      { owners: cfg.exclude_owners, repos: [...trackedRepos(cfg), ...Object.values(repos).map((r) => r.fullName)], since: user.createdAt.slice(0, 10), until: now.toISOString().slice(0, 10), hide: cfg.footprint.exclude, now: now.getTime() },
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

  const logins = [...new Map(cfg.projects.flatMap((p) => p.team).map((l) => [l.toLowerCase(), l])).values()];
  const people: Record<string, Person> = {};
  for (const l of logins) {
    const key = l.toLowerCase();
    const p = await fetchPerson(l, fetchImpl);
    people[key] = p.avatar || !prev.people?.[key] ? p : prev.people[key]!;
  }

  let focus: Focus | undefined = prev.focus;
  try {
    focus = await fetchFocus(gh, login, now);
  } catch (e) {
    warnings.push(`Could not refresh recent work by repository (${(e as Error).message}).`);
  }

  const notable: NotablePr[] = [];
  for (const ref of cfg.notable) {
    try {
      const pr = await fetchNotable(gh, ref);
      if (!pr) warnings.push(`Pull request ${ref} was not found; it is left out of the notable card.`);
      else {
        if (pr.author.toLowerCase() !== login.toLowerCase()) warnings.push(`Pull request ${ref} was opened by ${pr.author || "a deleted account"}, not ${login}.`);
        notable.push(pr);
      }
    } catch (e) {
      const old = prev.notable?.find((p) => p.ref === ref);
      warnings.push(`Could not refresh ${ref} (${(e as Error).message})${old ? "; using the last snapshot" : ""}.`);
      if (old) notable.push(old);
    }
  }

  const urls: Record<string, boolean> = {};
  const toCheck = [...cfg.projects.flatMap((p) => (p.url ? [p.url] : [])), ...cfg.achievements.map((a) => a.evidence)];
  await Promise.all(
    [...new Set(toCheck)].map(async (u) => {
      urls[u] = await checkUrl(u, fetchImpl);
      if (!urls[u]) warnings.push(`${u} did not respond with 2xx/3xx.`);
    }),
  );

  return { snapshot: { takenAt: now.toISOString(), user, repos, packages, footprint, stack, urls, ...(calendar ? { calendar } : {}), ...(portrait ? { portrait } : {}), ...(logins.length ? { people } : {}), ...(focus ? { focus } : {}), ...(notable.length ? { notable } : {}) }, warnings };
}
