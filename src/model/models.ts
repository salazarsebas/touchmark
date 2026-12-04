import type { Achievement, ComponentKind, Config, HeaderMetricKey, MetricKey, ProjectConfig } from "../config/schema";
import { distinctContributors } from "../data/metrics";
import { packageKey, type Snapshot } from "../data/snapshot";
import { delta, deltaSum, type History, seriesSum } from "../history/history";
import { formatCompact, formatDelta, formatHours, formatMonth, formatNumber, hostOf, plain, roundForAlt } from "./format";
import { newContributors } from "../data/maintenance";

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
  /** ASCII rows drawn beside the name when the portrait is placed in the header. */
  portrait?: string[];
  /** The light-ink variant for dark cards. */
  portraitLight?: string[];
  portraitStyle?: "halftone" | "ascii";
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
  network?: "mainnet" | "testnet";
  team: { login: string; avatar: string }[];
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
  /** Display width in the README, when the card is narrower than the default 830. */
  width?: number;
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
  const data: HeaderData = { name: cfg.profile.name, role: cfg.profile.role, thesis: cfg.profile.thesis, metrics, footer: footerSources(hosts), ...(cfg.portrait?.header && snap.portrait ? { portrait: snap.portrait.rows, portraitStyle: snap.portrait.style ?? "ascii", ...(snap.portrait.rowsLight ? { portraitLight: snap.portrait.rowsLight } : {}) } : {}) };
  const search = (q: string) => `https://github.com/search?q=${encodeURIComponent(q)}&type=pullrequests`;
  const both = cfg.header.metrics.includes("contributors") && cfg.header.metrics.includes("forks");
  const shortRepo = (full: string) => full.split("/")[1] ?? full;
  const perMetric: Record<HeaderMetricKey, Source[]> = {
    // With both repository metrics on the card, one link per repository covers them: its page shows
    // contributors and forks. With only one, link straight to the page for that figure.
    contributors: repos.map((r) => (both ? { label: shortRepo(r.fullName), url: r.url } : { label: `${shortRepo(r.fullName)} contributors`, url: `${r.url}/graphs/contributors` })),
    forks: repos.map((r) => (both ? { label: shortRepo(r.fullName), url: r.url } : { label: `${shortRepo(r.fullName)} forks`, url: `${r.url}/network/members` })),
    merged_prs: [{ label: "Merged PRs", url: search(`is:pr is:merged author:${snap.user.login}`) }],
    downloads: Object.values(snap.packages).map((p) => ({ label: `${hostOf(p.url)}/${p.name.split("/").pop()}`, url: p.url })),
    reviews: [{ label: "Reviews", url: search(`is:pr reviewed-by:${snap.user.login}`) }],
  };
  const sources: Source[] = [...new Map([...cfg.header.metrics.flatMap((k) => perMetric[k]), { label: "Metric definitions", url: DOCS_METRICS }].map((x) => [x.url, x])).values()];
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

function projectMetric(p: ProjectConfig, key: MetricKey, snap: Snapshot, hist: History): (MetricView & { histKeys: string[] }) | null {
  const repo = p.repo ? snap.repos[p.repo] ?? Object.values(snap.repos).find((r) => r.fullName.toLowerCase() === p.repo!.toLowerCase()) : undefined;
  const pkgs = p.packages.map((ref) => snap.packages[packageKey(ref)]).filter((x) => x !== undefined);
  let raw: number | undefined;
  let histKeys: string[] = [];
  let label = METRIC_LABEL[key];
  if (key === "downloads" || key === "downloads_recent") {
    if (!pkgs.length) return null;
    raw = pkgs.reduce((a, x) => a + (key === "downloads" ? x.downloads : x.recent), 0);
    histKeys = p.packages.filter((ref) => snap.packages[packageKey(ref)]).map((ref) => `pkg:${packageKey(ref)}:${key === "downloads" ? "downloads" : "recent"}`);
    if (key === "downloads_recent") label = `Downloads · ${pkgs[0]!.recentWindow}`;
  } else {
    if (!repo) return null;
    raw = { stars: repo.stars, forks: repo.forks, contributors: repo.contributors.length, merged_prs: repo.mergedPrs, releases: repo.releases }[key];
    histKeys = [`repo:${repo.fullName}:${key}`];
  }
  return { ...view(label, raw, formatDelta(deltaSum(hist, histKeys, TREND_DAYS), TREND_DAYS)), histKeys };
}

function buildProject(cfg: Config, p: ProjectConfig, index: number, snap: Snapshot, hist: History, warnings: string[]): ComponentModel | null {
  const repo = p.repo ? snap.repos[p.repo] ?? Object.values(snap.repos).find((r) => r.fullName.toLowerCase() === p.repo!.toLowerCase()) : undefined;
  if (p.repo && !repo) return null;
  const name = p.name ?? p.repo!.split("/")[1]!;
  const achievements = p.achievements.map((id) => cfg.achievements.find((a) => a.id === id)!).filter(Boolean).map((a) => achievementView(a, snap));

  let metrics: (MetricView & { histKeys: string[] })[] = [];
  if (p.metrics) {
    metrics = p.metrics.map((k) => projectMetric(p, k, snap, hist)).filter((x) => x !== null);
    for (const m of metrics) if (m.raw < WEAK) warnings.push(`Project "${p.id}" shows ${m.label} = ${m.raw}. Consider \`evidence: recognition\` or a stronger metric.`);
  } else if (p.evidence === "traction") {
    metrics = AUTO_ORDER.map((k) => projectMetric(p, k, snap, hist)).filter((x) => x !== null && x.raw >= WEAK) as (MetricView & { histKeys: string[] })[];
    metrics = metrics.slice(0, 4);
  }
  if (p.evidence !== "traction" && !p.metrics) metrics = [];

  const primary = metrics[0];
  const spark = primary && hist.length >= 7 ? seriesSum(hist, primary.histKeys, SPARK_DAYS) : [];
  const live = p.evidence === "product" && !!p.url && snap.urls[p.url] === true;
  const hosts = [...(repo || metrics.length ? ["api.github.com"] : []), ...p.packages.map((x) => `${x.registry === "crates" ? "crates.io" : "npmjs.com"}/${x.name}`), ...achievements.map((a) => a.host)];
  const data: ProjectData = {
    id: p.id,
    index,
    name,
    code: p.ref ?? `PRJ-${String(index + 1).padStart(2, "0")}`,
    description: plain(p.description ?? repo?.description ?? ""),
    evidence: p.evidence,
    stack: p.stack,
    metrics: metrics.map(({ histKeys: _h, ...m }) => m),
    spark,
    sparkLabel: primary ? `${primary.label.split(" · ")[0]} · ${SPARK_DAYS}d trend` : "",
    achievements,
    live,
    ...(p.url ? { host: hostOf(p.url) } : {}),
    ...(p.network ? { network: p.network } : {}),
    team: p.team.map((l) => ({ login: snap.people?.[l.toLowerCase()]?.login ?? l, avatar: snap.people?.[l.toLowerCase()]?.avatar ?? "" })),
    footer: footerSources(hosts.length ? hosts : ["touchmark.yml"]),
  };
  const sources: Source[] = [
    ...(repo ? [{ label: "GitHub", url: repo.url }] : []),
    ...p.packages.map((x) => ({ label: x.registry === "crates" ? "crates.io" : "npm", url: x.registry === "crates" ? `https://crates.io/crates/${x.name}` : `https://www.npmjs.com/package/${x.name}` })),
    ...p.achievements.map((id) => cfg.achievements.find((a) => a.id === id)!).filter(Boolean).map((a) => ({ label: `Evidence: ${a.title}`, url: a.evidence })),
    ...p.team.map((l) => ({ label: `@${l}`, url: `https://github.com/${l}` })),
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

export interface MaintainerData {
  metrics: MetricView[];
  repos: { name: string; contributors: number; mergeTime?: string }[];
  /** People behind the headline: everyone with a commit in the maintained repositories. */
  people: number;
  footer: string;
}

export interface FootprintData {
  entries: { fullName: string; stars: string; prs: string; avatar: string }[];
  more: number;
  footer: string;
}

export interface AchievementsData {
  items: AchievementView[];
  footer: string;
}

export interface StackData {
  langs: { name: string; color: string; share: number; label: string }[];
  footer: string;
}

/** "owner/repo" shortened to "repo" when no other listed repository shares that name. */
function shortName(full: string, all: string[]): string {
  const short = full.split("/")[1] ?? full;
  return all.filter((f) => f.split("/")[1]?.toLowerCase() === short.toLowerCase()).length > 1 ? full : short;
}

function maintainedRepos(cfg: Config, snap: Snapshot) {
  return cfg.maintained.map((name) => snap.repos[name] ?? Object.values(snap.repos).find((r) => r.fullName.toLowerCase() === name.toLowerCase())).filter((r) => r !== undefined);
}

/** Config-dependent series stored alongside the snapshot so maintainer deltas share the value's basis. */
export function historyExtras(cfg: Config, snap: Snapshot): Record<string, number> {
  const repos = maintainedRepos(cfg, snap);
  return {
    "maint:contributors": distinctContributors(repos).length,
    "maint:third_party_prs": repos.reduce((a, r) => a + r.thirdPartyMergedPrs, 0),
    ...(repos.some((r) => r.maintenance) ? { "maint:new_contributors": newContributors(repos.flatMap((r) => (r.maintenance ? [r.maintenance] : [])), new Date(snap.takenAt)) } : {}),
  };
}

function buildMaintainer(cfg: Config, snap: Snapshot, hist: History): ComponentModel | null {
  const repos = maintainedRepos(cfg, snap);
  if (!repos.length) return null;
  const thirdParty = repos.reduce((a, r) => a + r.thirdPartyMergedPrs, 0);
  const people = distinctContributors(repos).length;
  const metrics = [
    view("PR reviews", snap.user.reviewsLifetime, formatDelta(delta(hist, "user:reviews", TREND_DAYS), TREND_DAYS)),
    view("Reviews · 12 mo", snap.user.reviewsLastYear),
    view("Third-party PRs merged", thirdParty, formatDelta(delta(hist, "maint:third_party_prs", TREND_DAYS), TREND_DAYS)),
    view("Contributors", people, formatDelta(delta(hist, "maint:contributors", TREND_DAYS), TREND_DAYS)),
  ];
  const maint = repos.flatMap((r) => (r.maintenance ? [r.maintenance] : []));
  // With onboarding data, the fourth cell says how many people made their first merged PR this year;
  // the all-time contributor count stays in the headline.
  if (maint.length) metrics[3] = view("Onboarded · 12 mo", newContributors(maint, new Date(snap.takenAt)), formatDelta(delta(hist, "maint:new_contributors", TREND_DAYS), TREND_DAYS));
  const data: MaintainerData = {
    metrics,
    people,
    repos: repos
      .map((r) => ({ name: shortName(r.fullName, repos.map((x) => x.fullName)), contributors: r.contributors.length, ...(r.maintenance?.medianMergeHours != null ? { mergeTime: formatHours(r.maintenance.medianMergeHours) } : {}) }))
      .sort((a, b) => b.contributors - a.contributors),
    footer: footerSources(["api.github.com"]),
  };
  return {
    key: "maintainer",
    kind: "maintainer",
    title: "Maintainer and technical leadership",
    alt: `Maintainer: ${roundForAlt(snap.user.reviewsLifetime)} pull request reviews, ${roundForAlt(thirdParty)} third-party pull requests merged from ${roundForAlt(people)} contributors across ${repos.length} repositories`,
    link: repos[0]!.url,
    sources: [...repos.map((r) => ({ label: `${r.fullName} contributors`, url: `${r.url}/graphs/contributors` })), { label: "Metric definitions", url: DOCS_METRICS }],
    data,
  };
}

function buildFootprint(snap: Snapshot, warnings: string[]): ComponentModel | null {
  const fp = snap.footprint;
  if (!fp.top.length) {
    warnings.push("The ecosystem footprint has no external repositories with merged pull requests; the footprint card is skipped.");
    return null;
  }
  const entries = fp.top.map((e) => ({ fullName: e.fullName, stars: formatCompact(e.stars), prs: `${e.mergedPrs} merged PR${e.mergedPrs === 1 ? "" : "s"}`, avatar: e.ownerAvatar }));
  const data: FootprintData = { entries, more: Math.max(0, fp.totalRepos - fp.top.length), footer: footerSources(["api.github.com"]) };
  return {
    key: "footprint",
    kind: "footprint",
    title: "Ecosystem footprint",
    alt: `Merged contributions to ${roundForAlt(fp.totalRepos)} external repositories, including ${fp.top.slice(0, 3).map((e) => e.fullName).join(", ")}`,
    link: `https://github.com/search?q=${encodeURIComponent(`is:pr is:merged author:${snap.user.login} -user:${snap.user.login}`)}&type=pullrequests`,
    sources: [{ label: "Merged PRs on GitHub", url: `https://github.com/search?q=${encodeURIComponent(`is:pr is:merged author:${snap.user.login} -user:${snap.user.login}`)}&type=pullrequests` }],
    data,
  };
}

function buildAchievements(cfg: Config, snap: Snapshot, warnings: string[]): ComponentModel | null {
  if (!cfg.achievements.length) return null;
  const sorted = [...cfg.achievements].sort((a, b) => b.date.localeCompare(a.date));
  for (const a of sorted) if (snap.urls[a.evidence] === false) warnings.push(`Evidence for achievement "${a.id}" (${a.evidence}) did not respond; it is shown without the evidence check.`);
  const data: AchievementsData = { items: sorted.map((a) => achievementView(a, snap)), footer: footerSources([...new Set(sorted.map((a) => hostOf(a.evidence)))].slice(0, 3)) };
  return {
    key: "achievements",
    kind: "achievements",
    title: "Recognition",
    alt: `Recognition: ${sorted.map((a) => a.title).join("; ")}`,
    sources: sorted.map((a) => ({ label: a.title, url: a.evidence })),
    data,
  };
}

function buildStack(snap: Snapshot): ComponentModel | null {
  if (!snap.stack.length) return null;
  const data: StackData = { langs: snap.stack.map((l) => ({ ...l, label: l.share >= 0.01 ? `${Math.round(l.share * 100)}%` : "<1%" })), footer: footerSources(["api.github.com"]) };
  return {
    key: "stack",
    kind: "stack",
    title: "Languages",
    alt: `Languages weighted by authorship: ${snap.stack.slice(0, 5).map((l) => `${l.name} ${Math.round(l.share * 100)}%`).join(", ")}`,
    sources: [{ label: "GitHub API", url: GITHUB_API.url }, { label: "Metric definitions", url: DOCS_METRICS }],
    data,
  };
}

export interface ContributionsData {
  weeks: number[][];
  total: string;
  months: { week: number; label: string }[];
  footer: string;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function buildContributions(snap: Snapshot): ComponentModel | null {
  const cal = snap.calendar;
  if (!cal || !cal.weeks.length || cal.total === 0) return null;
  const start = Date.parse(cal.start);
  const months: { week: number; label: string }[] = [];
  let last = -1;
  cal.weeks.forEach((_, w) => {
    const m = new Date(start + w * 7 * 86_400_000).getUTCMonth();
    if (m !== last && w < cal.weeks.length - 2) months.push({ week: w, label: MONTHS[m]! });
    last = m;
  });
  if (months[0]?.week === 0 && months[1] && months[1].week < 3) months.shift(); // avoid two labels crowding the left edge
  const login = snap.user.login;
  return {
    key: "contributions",
    kind: "contributions",
    title: "Contributions in the last year",
    alt: `${roundForAlt(cal.total)} contributions in the last year, with an animated snake eating the contribution graph`,
    link: `https://github.com/${login}`,
    sources: [{ label: "Contribution graph", url: `https://github.com/${login}` }],
    data: { weeks: cal.weeks, total: formatNumber(cal.total), months, footer: footerSources(["api.github.com"]) } satisfies ContributionsData,
  };
}

export interface PortraitData {
  rows: string[];
  rowsLight?: string[];
  style: "halftone" | "ascii";
  login: string;
  footer: string;
}

function buildPortrait(cfg: Config, snap: Snapshot): ComponentModel | null {
  if (!cfg.portrait || !snap.portrait?.rows.length) return null;
  const login = snap.user.login;
  const avatar = snap.portrait.source === "avatar";
  return {
    key: "portrait",
    kind: "portrait",
    title: `${cfg.profile.name}, portrait`,
    alt: `${snap.portrait.style === "halftone" ? "Halftone" : "ASCII"} portrait of ${cfg.profile.name}`,
    link: `https://github.com/${login}`,
    sources: [{ label: avatar ? "GitHub avatar" : "Portrait image", url: avatar ? `https://github.com/${login}` : `https://github.com/${login}/${login}/blob/HEAD/${snap.portrait.source.replace(/^\.\//, "")}` }],
    width: 400,
    data: { rows: snap.portrait.rows, style: snap.portrait.style ?? "ascii", ...(snap.portrait.rowsLight ? { rowsLight: snap.portrait.rowsLight } : {}), login, footer: `SRC ${avatar ? "GitHub avatar" : snap.portrait.source}` } satisfies PortraitData,
  };
}

export interface FocusData {
  days: number;
  total: string;
  repos: { name: string; share: number; label: string; count: number }[];
  footer: string;
}

const FOCUS_ROWS = 5;

function buildFocus(snap: Snapshot): ComponentModel | null {
  const f = snap.focus;
  if (!f || f.total === 0 || !f.repos.length) return null;
  const top = f.repos.slice(0, FOCUS_ROWS);
  const rest = f.repos.slice(FOCUS_ROWS).reduce((a, r) => a + r.count, 0);
  const rows = top.map((r) => ({ name: r.fullName, count: r.count, share: r.count / f.total }));
  if (rest > 0) rows.push({ name: `${f.repos.length - FOCUS_ROWS} other repositories`, count: rest, share: rest / f.total });
  const label = (s: number) => (s >= 0.01 ? `${Math.round(s * 100)}%` : "<1%");
  const login = snap.user.login;
  const from = new Date(Date.parse(snap.takenAt) - f.days * 86_400_000).toISOString().slice(0, 10);
  return {
    key: "focus",
    kind: "focus",
    title: `Where the last ${f.days} days went`,
    alt: `Public work in the last ${f.days} days: ${top.slice(0, 3).map((r) => `${r.fullName} ${Math.round((r.count / f.total) * 100)}%`).join(", ")}`,
    link: `https://github.com/${login}`,
    sources: [{ label: "Contribution activity", url: `https://github.com/${login}?tab=overview&from=${from}` }, { label: "Metric definitions", url: DOCS_METRICS }],
    data: { days: f.days, total: formatNumber(f.total), repos: rows.map((r) => ({ ...r, label: label(r.share) })), footer: footerSources(["api.github.com"]) } satisfies FocusData,
  };
}

export interface NotableData {
  items: { repo: string; title: string; additions: string; deletions: string; status: string; merged: boolean }[];
  footer: string;
}

function buildNotable(snap: Snapshot): ComponentModel | null {
  const prs = snap.notable ?? [];
  if (!prs.length) return null;
  const items = prs.map((p) => ({
    repo: p.repo,
    title: plain(p.title),
    additions: `+${formatNumber(p.additions)}`,
    deletions: `−${formatNumber(p.deletions)}`,
    merged: p.state === "MERGED",
    status: p.state === "MERGED" && p.mergedAt ? `Merged ${formatMonth(p.mergedAt.slice(0, 7))}` : p.state === "OPEN" ? "Open" : "Closed",
  }));
  return {
    key: "notable",
    kind: "notable",
    title: "Notable pull requests",
    alt: `Notable pull requests: ${items.map((i) => `${i.title} (${i.repo})`).join("; ")}`,
    sources: prs.map((p) => ({ label: `${p.repo}#${p.ref.split("#")[1]}`, url: p.url })),
    data: { items, footer: footerSources(["api.github.com"]) } satisfies NotableData,
  };
}

export function buildModels(cfg: Config, snap: Snapshot, hist: History): BuildResult {
  const warnings: string[] = [];
  const models: ComponentModel[] = [buildHeader(cfg, snap, hist)];
  cfg.projects.forEach((p, i) => {
    const m = buildProject(cfg, p, i, snap, hist, warnings);
    if (m) models.push(m);
  });
  for (const m of [buildMaintainer(cfg, snap, hist), buildFootprint(snap, warnings), buildAchievements(cfg, snap, warnings), buildStack(snap), buildContributions(snap), buildPortrait(cfg, snap), buildFocus(snap), buildNotable(snap)]) if (m) models.push(m);
  return { models, warnings };
}
