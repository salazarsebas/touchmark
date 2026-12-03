import { describe, expect, test } from "bun:test";
import { join } from "node:path";
import { ConfigError, loadConfig, parseConfig } from "../src/config/load";

const minimal = `profile: { name: Ada, role: Engineer, thesis: Builds things }\n`;

function errorOf(text: string): string {
  try {
    parseConfig(text);
  } catch (e) {
    expect(e).toBeInstanceOf(ConfigError);
    return (e as Error).message;
  }
  throw new Error("expected ConfigError");
}

describe("config", () => {
  test("applies defaults", () => {
    const c = parseConfig(minimal);
    expect(c.theme).toBe("instrument");
    expect(c.accent).toBe("blue");
    expect(c.animations).toBe(true);
    expect(c.header.metrics).toEqual(["contributors", "forks", "merged_prs", "downloads"]);
    expect(c.footprint).toEqual({ limit: 6, pin: [], exclude: [] });
    expect(c.notable).toEqual([]);
    expect(c.stack.limit).toBe(8);
    expect(c.projects).toEqual([]);
    expect(c.achievements).toEqual([]);
  });

  test("parses the spec example", () => {
    const c = loadConfig(join(import.meta.dir, "fixtures/config/full.yml"));
    expect(c.projects.map((p) => p.id)).toEqual(["akkuea", "cougr", "lumenwipe"]);
    expect(c.projects[1]!.packages).toEqual([{ registry: "crates", name: "cougr-core" }]);
    expect(c.achievements[0]!.date).toBe("2026-05");
  });

  test("limits header metrics to 4", () => {
    expect(errorOf(minimal + "header: { metrics: [contributors, forks, merged_prs, downloads, reviews] }")).toContain("header.metrics");
  });

  test("limits project metrics to 4", () => {
    expect(errorOf(minimal + "projects: [{ repo: a/b, evidence: traction, metrics: [stars, forks, contributors, merged_prs, releases] }]")).toContain("projects.0.metrics");
  });

  test("requires repo or name and url", () => {
    expect(errorOf(minimal + "projects: [{ name: X, evidence: traction }]")).toContain("projects.0");
  });

  test("product evidence requires url", () => {
    expect(errorOf(minimal + "projects: [{ repo: a/b, evidence: product }]")).toContain("url");
  });

  test("project ids must be unique", () => {
    expect(errorOf(minimal + "projects: [{ repo: a/b, evidence: traction }, { repo: c/b, evidence: traction }]")).toContain("duplicate project id");
  });

  test("project achievements must reference existing ids", () => {
    expect(errorOf(minimal + "projects: [{ repo: a/b, evidence: recognition, achievements: [nope] }]")).toContain("nope");
  });

  test("achievement evidence must be https", () => {
    expect(errorOf(minimal + "achievements: [{ id: x, date: 2026-01, title: T, issuer: I, evidence: 'http://x.org' }]")).toContain("achievements.0.evidence");
  });

  test("achievement date format", () => {
    expect(errorOf(minimal + "achievements: [{ id: x, date: 'Jan 2026', title: T, issuer: I, evidence: 'https://x.org' }]")).toContain("achievements.0.date");
  });

  test("accepts a year-only achievement date", () => {
    const c = parseConfig(minimal + "achievements: [{ id: x, date: 2026, title: T, issuer: I, evidence: 'https://x.org' }]");
    expect(c.achievements[0]!.date).toBe("2026");
  });

  test("rejects unknown keys", () => {
    expect(errorOf(minimal + "projects: [{ repo: a/b, evidence: traction, metric: [stars] }]")).toContain("metric");
  });

  test("lists every issue", () => {
    const msg = errorOf(minimal + "theme: neon\naccent: '#ff0000'\n");
    expect(msg).toContain("theme");
    expect(msg).toContain("accent");
  });
});
