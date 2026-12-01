import { distinctContributors } from "../data/metrics";
import type { Snapshot } from "../data/snapshot";

export interface HistoryPoint {
  date: string;
  values: Record<string, number>;
}

export type History = HistoryPoint[];

const KEEP_DAYS = 400;
const MIN_POINTS = 7;
const DAY = 86_400_000;

/** Flattens a snapshot into the numeric series Touchmark tracks over time. */
export function flatten(s: Snapshot): Record<string, number> {
  const v: Record<string, number> = {
    "user:merged_prs": s.user.mergedPrs,
    "user:reviews": s.user.reviewsLifetime,
    "user:reviews_last_year": s.user.reviewsLastYear,
  };
  const repos = Object.values(s.repos);
  for (const r of repos) {
    const k = `repo:${r.fullName}`;
    v[`${k}:stars`] = r.stars;
    v[`${k}:forks`] = r.forks;
    v[`${k}:releases`] = r.releases;
    v[`${k}:contributors`] = r.contributors.length;
    v[`${k}:merged_prs`] = r.mergedPrs;
    v[`${k}:third_party_prs`] = r.thirdPartyMergedPrs;
  }
  for (const [key, p] of Object.entries(s.packages)) {
    v[`pkg:${key}:downloads`] = p.downloads;
    v[`pkg:${key}:recent`] = p.recent;
  }
  v["agg:forks"] = repos.reduce((a, r) => a + r.forks, 0);
  v["agg:stars"] = repos.reduce((a, r) => a + r.stars, 0);
  v["agg:contributors"] = distinctContributors(repos).length;
  v["agg:third_party_prs"] = repos.reduce((a, r) => a + r.thirdPartyMergedPrs, 0);
  v["agg:downloads"] = Object.values(s.packages).reduce((a, p) => a + p.downloads, 0);
  return v;
}

/** Adds a snapshot (plus config-dependent series in `extra`) to the history. */
export function appendSnapshot(h: History, s: Snapshot, extra: Record<string, number> = {}): History {
  const date = s.takenAt.slice(0, 10);
  const next = h.filter((p) => p.date !== date).concat({ date, values: { ...flatten(s), ...extra } });
  next.sort((a, b) => a.date.localeCompare(b.date));
  const cutoff = Date.parse(date) - (KEEP_DAYS - 1) * DAY;
  return next.filter((p) => Date.parse(p.date) >= cutoff);
}

/** Values of `key` over the last `days` days, oldest first. */
export function series(h: History, key: string, days: number): number[] {
  const last = h.at(-1);
  if (!last) return [];
  const from = Date.parse(last.date) - days * DAY;
  return h.filter((p) => Date.parse(p.date) >= from && key in p.values).map((p) => p.values[key]!);
}

/** Change of `key` against the newest point at least `days` old; null when history cannot support an honest delta. */
export function delta(h: History, key: string, days: number): number | null {
  if (h.length < MIN_POINTS) return null;
  const last = h.at(-1)!;
  const current = last.values[key];
  if (current === undefined) return null;
  const limit = Date.parse(last.date) - days * DAY;
  const base = [...h].reverse().find((p) => Date.parse(p.date) <= limit && key in p.values);
  return base ? current - base.values[key]! : null;
}

/** Sum of several series' deltas; null unless every series supports an honest delta. */
export function deltaSum(h: History, keys: string[], days: number): number | null {
  let total = 0;
  for (const k of keys) {
    const d = delta(h, k, days);
    if (d === null) return null;
    total += d;
  }
  return total;
}

/** Per-day sum of several series over the last `days` days, using only days where all of them exist. */
export function seriesSum(h: History, keys: string[], days: number): number[] {
  const last = h.at(-1);
  if (!last) return [];
  const from = Date.parse(last.date) - days * 86_400_000;
  return h.filter((p) => Date.parse(p.date) >= from && keys.every((k) => k in p.values)).map((p) => keys.reduce((a, k) => a + p.values[k]!, 0));
}
