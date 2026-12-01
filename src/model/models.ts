import type { Achievement, ComponentKind, Config, HeaderMetricKey, MetricKey, ProjectConfig } from "../config/schema";
import { distinctContributors } from "../data/metrics";
import { packageKey, type Snapshot } from "../data/snapshot";
import { delta, type History, series } from "../history/history";
import { formatDelta, formatNumber, hostOf, roundForAlt } from "./format";

export { roundForAlt } from "./format";

export const DOCS_METRICS = "https://github.com/salazarsebas/touchmark/blob/main/docs/metrics.md";
const GITHUB_API = { label: "GitHub API", url: "https://docs.github.com/en/graphql" };
const TREND_DAYS = 30;
const SPARK_DAYS = 90;
const WEAK = 10;

export interface Source {
  label: string;
  url: string;
}

export interface MetricView {
  label: string;
  value: string;
  raw: number;
  delta?: string;
}

export interface AchievementView {
  title: string;
  issuer: string;
  date: string;
  host: string;
  verified: boolean;
}

export interface HeaderData {
  name: string;
  role: string;
  thesis: string;
  metrics: MetricView[];
  footer: string;
}

export interface ProjectData {
  id: string;
  index: number;
  name: string;
  code: string;
  description: string;
  evidence: "traction" | "recognition" | "product";
  stack: string[];
  metrics: MetricView[];
  spark: number[];
  sparkLabel: string;
  achievements: AchievementView[];
  live: boolean;
  host?: string;
  footer: string;
}

export interface ComponentModel {
  key: string;
  kind: ComponentKind;
  title: string;
  alt: string;
  link?: string;
  sources: Source[];
  data: unknown;
}

export interface BuildResult {
  models: ComponentModel[];
  warnings: string[];
}

const view = (label: string, raw: number, d?: string): MetricView => ({ label, raw, value: formatNumber(raw), ...(d ? { delta: d } : {}) });

export function achievementView(a: Achievement, snap: Snapshot): AchievementView {
  return { title: a.title, issuer: a.issuer, date: a.date, host: hostOf(a.evidence), verified: snap.urls[a.evidence] !== false };
}

function footerSources(hosts: string[]): string {
  return `SRC ${[...new Set(hosts)].join(" · ")}`;
}

function buildHeader(cfg: Config, snap: Snapshot, hist: History): ComponentModel {
  const repos = Object.values(snap.repos);
  const values: Record<HeaderMetricKey, { label: string; raw: number; key: string; alt: string }> = {
    contributors: { label: "Contributors", raw: distinctContributors(repos).length, key: "agg:contributors", alt: "contributors" },
    forks: { label: "Forks", raw: repos.reduce((a, r) => a + r.forks, 0), key: "agg:forks", alt: "forks" },
    merged_prs: { label: "Merged PRs", raw: snap.user.mergedPrs, key: "user:merged_prs", alt: "merged pull requests" },
    downloads: { label: "Package downloads", raw: Object.values(snap.packages).reduce((a, p) => a + p.downloads, 0), key: "agg:downloads", alt: "package downloads" },
    reviews: { label: "PR reviews", raw: snap.user.reviewsLifetime, key: "user:reviews", alt: "pull request reviews" },
  };
  const chosen = cfg.header.metrics.filter((k) => !(k === "downloads" && Object.keys(snap.packages).length === 0)).map((k) => values[k]);
  const metrics = chosen.map((v) => view(v.label, v.raw, formatDelta(delta(hist, v.key, TREND_DAYS), TREND_DAYS)));
  const hosts = ["api.github.com", ...(Object.keys(snap.packages).length ? [...new Set(Object.values(snap.packages).map((p) => hostOf(p.url)))] : [])];
  const data: HeaderData = { name: cfg.profile.name, role: cfg.profile.role, thesis: cfg.profile.thesis, metrics, footer: footerSources(hosts) };
  const sources: Source[] = [GITHUB_API, ...Object.values(snap.packages).map((p) => ({ label: hostOf(p.url) + "/" + p.name.split("/").pop(), url: p.url })), { label: "Metric definitions", url: DOCS_METRICS }];
  return {
    key: "header",
    kind: "header",
    title: `${cfg.profile.name}, ${cfg.profile.role}`,
    alt: `${cfg.profile.name}, ${cfg.profile.role}: ${chosen.map((v) => `${roundForAlt(v.raw)} ${v.alt}`).join(", ")}`,
    link: `https://github.com/${snap.user.login}`,
    sources,
    data,
  };
}

const METRIC_LABEL: Record<MetricKey, string> = {
  stars: "Stars",
  forks: "Forks",
  contributors: "Contributors",
  merged_prs: "Merged PRs",
  releases: "Releases",
  downloads: "Downloads",
  downloads_recent: "Downloads",
};

const AUTO_ORDER: MetricKey[] = ["downloads_recent", "contributors", "forks", "stars", "merged_prs", "releases", "downloads"];

function projectMetric(p: ProjectConfig, key: MetricKey, snap: Snapshot, hist: History): (MetricView & { histKey: string }) | null {
  const repo = p.repo ? snap.repos[p.repo] ?? Object.values(snap.repos).find((r) => r.fullName.toLowerCase() === p.repo!.toLowerCase()) : undefined;
  const pkgs = p.packages.map((ref) => snap.packages[packageKey(ref)]).filter((x) => x !== undefined);
  let raw: number | undefined;
  let histKey = "";
  let label = METRIC_LABEL[key];
  if (key === "downloads" || key === "downloads_recent") {
    if (!pkgs.length) return null;
    raw = pkgs.reduce((a, x) => a + (key === "downloads" ? x.downloads : x.recent), 0);
    histKey = `pkg:${packageKey(p.packages[0]!)}:${key === "downloads" ? "downloads" : "recent"}`;
    if (key === "downloads_recent") label = `Downloads · ${pkgs[0]!.recentWindow}`;
  } else {
    if (!repo) return null;
    raw = { stars: repo.stars, forks: repo.forks, contributors: repo.contributors.length, merged_prs: repo.mergedPrs, releases: repo.releases }[key];
    histKey = `repo:${repo.fullName}:${key}`;
  }
  return { ...view(label, raw, formatDelta(delta(hist, histKey, TREND_DAYS), TREND_DAYS)), histKey };
}

function buildProject(cfg: Config, p: ProjectConfig, index: number, snap: Snapshot, hist: History, warnings: string[]): ComponentModel | null {
  const repo = p.repo ? snap.repos[p.repo] ?? Object.values(snap.repos).find((r) => r.fullName.toLowerCase() === p.repo!.toLowerCase()) : undefined;
  if (p.repo && !repo) return null;
  const name = p.name ?? p.repo!.split("/")[1]!;
  const achievements = p.achievements.map((id) => cfg.achievements.find((a) => a.id === id)!).filter(Boolean).map((a) => achievementView(a, snap));

  let metrics: (MetricView & { histKey: string })[] = [];
  if (p.metrics) {
    metrics = p.metrics.map((k) => projectMetric(p, k, snap, hist)).filter((x) => x !== null);
    for (const m of metrics) if (m.raw < WEAK) warnings.push(`Project "${p.id}" shows ${m.label} = ${m.raw}. Consider \`evidence: recognition\` or a stronger metric.`);
  } else if (p.evidence === "traction") {
    metrics = AUTO_ORDER.map((k) => projectMetric(p, k, snap, hist)).filter((x) => x !== null && x.raw >= WEAK) as (MetricView & { histKey: string })[];
    metrics = metrics.slice(0, 4);
  }
  if (p.evidence !== "traction" && !p.metrics) metrics = [];

  const primary = metrics[0];
  const spark = primary && hist.length >= 7 ? series(hist, primary.histKey, SPARK_DAYS) : [];
  const live = p.evidence === "product" && !!p.url && snap.urls[p.url] === true;
  const hosts = [...(repo || metrics.length ? ["api.github.com"] : []), ...p.packages.map((x) => `${x.registry === "crates" ? "crates.io" : "npmjs.com"}/${x.name}`), ...achievements.map((a) => a.host)];
  const data: ProjectData = {
    id: p.id,
    index,
    name,
    code: p.ref ?? `PRJ-${String(index + 1).padStart(2, "0")}`,
    description: p.description ?? repo?.description ?? "",
    evidence: p.evidence,
    stack: p.stack,
    metrics: metrics.map(({ histKey: _h, ...m }) => m),
    spark,
    sparkLabel: primary ? `${primary.label.split(" · ")[0]} · ${SPARK_DAYS}d trend` : "",
    achievements,
    live,
    ...(p.url ? { host: hostOf(p.url) } : {}),
    footer: footerSources(hosts.length ? hosts : ["touchmark.yml"]),
  };
  const sources: Source[] = [
    ...(repo ? [{ label: "GitHub", url: repo.url }] : []),
    ...p.packages.map((x) => ({ label: x.registry === "crates" ? "crates.io" : "npm", url: x.registry === "crates" ? `https://crates.io/crates/${x.name}` : `https://www.npmjs.com/package/${x.name}` })),
    ...p.achievements.map((id) => cfg.achievements.find((a) => a.id === id)!).filter(Boolean).map((a) => ({ label: `Evidence: ${a.title}`, url: a.evidence })),
  ];
  const altFacts = metrics.length ? metrics.map((m) => `${roundForAlt(m.raw)} ${m.label.toLowerCase().replace(" · 90d", " in 90 days").replace(" · 30d", " in 30 days")}`) : achievements.map((a) => a.title);
  return {
    key: `project-${p.id}`,
    kind: "project",
    title: name,
    alt: `${name}: ${altFacts.join(", ") || data.description}`,
    link: p.url ?? repo?.url,
    sources,
    data,
  };
}

export function buildModels(cfg: Config, snap: Snapshot, hist: History): BuildResult {
  const warnings: string[] = [];
  const models: ComponentModel[] = [buildHeader(cfg, snap, hist)];
  cfg.projects.forEach((p, i) => {
    const m = buildProject(cfg, p, i, snap, hist, warnings);
    if (m) models.push(m);
  });
  return { models, warnings };
}
