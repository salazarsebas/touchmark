import { z } from "zod";

export const THEMES = ["instrument", "specsheet", "folio"] as const;
export const ACCENTS = ["blue", "green", "amber", "violet", "rose", "lime", "mono"] as const;
export const METRIC_KEYS = ["stars", "forks", "contributors", "merged_prs", "releases", "downloads", "downloads_recent"] as const;
export const HEADER_METRIC_KEYS = ["contributors", "forks", "merged_prs", "downloads", "reviews"] as const;
export const EVIDENCE = ["traction", "recognition", "product"] as const;
export const NETWORKS = ["mainnet", "testnet"] as const;

export type ThemeName = (typeof THEMES)[number];
export type Accent = (typeof ACCENTS)[number];
export type MetricKey = (typeof METRIC_KEYS)[number];
export type HeaderMetricKey = (typeof HEADER_METRIC_KEYS)[number];
export type Evidence = (typeof EVIDENCE)[number];
export type Network = (typeof NETWORKS)[number];
export type ComponentKind = "header" | "project" | "maintainer" | "footprint" | "achievements" | "stack" | "contributions" | "portrait" | "focus" | "notable";

const repoName = z.string().regex(/^[\w.-]+\/[\w.-]+$/, "must look like owner/repo");
const httpsUrl = z.string().url().refine((u) => u.startsWith("https://"), "must be an https:// URL");
const text = z.coerce.string().min(1);
const login = z.string().regex(/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/, "must be a GitHub login");

const packageRef = z.object({ registry: z.enum(["crates", "npm"]), name: text }).strict();

const projectInput = z
  .object({
    id: z.string().regex(/^[a-z0-9-]+$/, "use lowercase letters, digits and dashes").optional(),
    repo: repoName.optional(),
    name: text.optional(),
    url: httpsUrl.optional(),
    description: text.optional(),
    ref: text.optional(),
    evidence: z.enum(EVIDENCE),
    metrics: z.array(z.enum(METRIC_KEYS)).max(4, "at most 4 metrics").optional(),
    packages: z.array(packageRef).default([]),
    achievements: z.array(text).default([]),
    stack: z.array(text).default([]),
    network: z.enum(NETWORKS).optional(),
    team: z.array(login).max(6, "at most 6 people").default([]),
  })
  .strict()
  .superRefine((p, ctx) => {
    if (!p.repo && !(p.name && p.url)) ctx.addIssue({ code: "custom", message: "needs `repo`, or both `name` and `url`" });
    if (p.evidence === "product" && !p.url) ctx.addIssue({ code: "custom", path: ["url"], message: "`product` evidence needs a `url`" });
  });

const achievement = z
  .object({
    id: z.string().regex(/^[a-z0-9-]+$/, "use lowercase letters, digits and dashes"),
    date: z.coerce.string().regex(/^\d{4}(-\d{2}(-\d{2})?)?$/, "use YYYY, YYYY-MM or YYYY-MM-DD"),
    title: text,
    issuer: text,
    evidence: httpsUrl,
    project: text.optional(),
  })
  .strict();

export const configSchema = z
  .object({
    profile: z.object({ name: text, role: text, thesis: text }).strict(),
    theme: z.enum(THEMES).default("instrument"),
    accent: z.enum(ACCENTS).default("blue"),
    animations: z.boolean().default(true),
    maintained: z.array(repoName).default([]),
    exclude_owners: z.array(text).default([]),
    header: z
      .object({ metrics: z.array(z.enum(HEADER_METRIC_KEYS)).min(1).max(4, "at most 4 metrics").default(["contributors", "forks", "merged_prs", "downloads"]) })
      .strict()
      .default({ metrics: ["contributors", "forks", "merged_prs", "downloads"] }),
    projects: z.array(projectInput).default([]),
    achievements: z.array(achievement).default([]),
    portrait: z
      .object({
        image: text.default("avatar"),
        style: z.enum(["halftone", "ascii"]).default("halftone"),
        columns: z.number().int().min(24).max(96).optional(),
        header: z.boolean().default(true),
      })
      .strict()
      .optional(),
    footprint: z
      .object({ limit: z.number().int().min(1).max(12).default(6), pin: z.array(repoName).default([]), exclude: z.array(repoName).default([]) })
      .strict()
      .default({ limit: 6, pin: [], exclude: [] }),
    notable: z.array(z.string().regex(/^[\w.-]+\/[\w.-]+#\d+$/, "use owner/repo#number")).max(6, "at most 6 pull requests").default([]),
    stack: z
      .object({ limit: z.number().int().min(1).max(12).default(8), include: z.array(repoName).default([]), exclude: z.array(repoName).default([]) })
      .strict()
      .default({ limit: 8, include: [], exclude: [] }),
  })
  .strict();

type ParsedConfig = z.infer<typeof configSchema>;
export type PackageRef = z.infer<typeof packageRef>;
export type Achievement = z.infer<typeof achievement>;
export type ProjectConfig = Omit<ParsedConfig["projects"][number], "id"> & { id: string };
export type Config = Omit<ParsedConfig, "projects"> & { projects: ProjectConfig[] };
