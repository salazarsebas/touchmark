import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { publishFiles, readBranchFile } from "../src/output/branch";
import { run } from "../src/run";
import { fakeFetch, gql, json, rest } from "./helpers/fake-fetch";

const git = (cwd: string, ...args: string[]) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "-c", "init.defaultBranch=main", ...args], { cwd, encoding: "utf8" }).trim();

let root: string;
let origin: string;
let work: string;

const CONFIG = `profile: { name: Ada Lovelace, role: Engineer, thesis: Builds analytical engines. }
maintained: [ada/engine]
projects:
  - repo: ada/engine
    evidence: traction
    metrics: [stars, forks]
`;

function setup() {
  root = mkdtempSync(join(tmpdir(), "tm-run-"));
  origin = join(root, "origin.git");
  work = join(root, "work");
  git(root, "init", "--bare", origin);
  git(root, "clone", origin, work);
  writeFileSync(join(work, "README.md"), "# Ada\n\n<!-- touchmark:header -->\n<!-- /touchmark -->\n\n<!-- touchmark:projects -->\n<!-- /touchmark -->\n");
  writeFileSync(join(work, "touchmark.yml"), CONFIG);
  git(work, "add", ".");
  git(work, "commit", "-m", "init");
  git(work, "push", "origin", "HEAD:main");
}

function github() {
  return fakeFetch([
    gql("createdAt", { user: { login: "ada", name: "Ada", createdAt: "2026-01-01T00:00:00Z", pullRequests: { totalCount: 42 } }, publicMerged: { issueCount: 42 } }),
    gql("contributionsCollection", { user: { y0: { totalPullRequestReviewContributions: 12 }, last: { totalPullRequestReviewContributions: 12 } } }),
    gql("repository(owner", { repository: { nameWithOwner: "ada/engine", url: "https://github.com/ada/engine", description: "The analytical engine.", stargazerCount: 120, forkCount: 33, releases: { totalCount: 2 } }, merged: { issueCount: 50 }, thirdParty: { issueCount: 20 } }),
    gql("merged: search", { merged: { issueCount: 50 }, thirdParty: { issueCount: 20 } }),
    rest("/repos/ada/engine/contributors", [{ login: "ada", type: "User" }, { login: "charles", type: "User" }]),
    { match: (u, b) => u.endsWith("/graphql") && b.includes("search("), respond: () => json({ data: { search: { issueCount: 0, pageInfo: { hasNextPage: false, endCursor: null }, nodes: [] } } }) },
    gql("repositories(", { user: { id: "U", repositories: { pageInfo: { hasNextPage: false, endCursor: null }, nodes: [] } } }),
  ]);
}

const env = (extra: Record<string, string> = {}) => ({ GITHUB_WORKSPACE: work, GITHUB_REPOSITORY: "ada/ada", GITHUB_REPOSITORY_OWNER: "ada", GITHUB_REF_NAME: "main", GITHUB_REF_TYPE: "branch", GITHUB_EVENT_NAME: "schedule", ...extra });
const inputs = { config: "touchmark.yml", output_branch: "touchmark", readme: "README.md", token: "t" };
const fonts = new URL("../fonts/", import.meta.url);

describe("publishFiles", () => {
  beforeAll(setup);
  afterAll(() => rmSync(root, { recursive: true, force: true }));

  test("creates the branch, keeps unrelated files, and reports no-op commits", async () => {
    expect(await publishFiles({ branch: "out", files: { "a.svg": "<svg/>" }, message: "m", cwd: work })).toBe(true);
    // someone else adds a file on the branch
    const other = join(root, "other");
    git(root, "clone", "--branch", "out", origin, other);
    writeFileSync(join(other, "snake.svg"), "<svg/>");
    git(other, "add", ".");
    git(other, "commit", "-m", "snake");
    git(other, "push", "origin", "HEAD:out");

    expect(await publishFiles({ branch: "out", files: { "a.svg": "<svg/>" }, message: "m", cwd: work })).toBe(false);
    expect(await publishFiles({ branch: "out", files: { "b.svg": "<svg/>" }, message: "m", cwd: work })).toBe(true);
    const files = git(work, "ls-tree", "-r", "--name-only", "origin/out").split("\n");
    expect(files).toEqual(["snake.svg", "touchmark/a.svg", "touchmark/b.svg"]);
    expect(await readBranchFile(work, "out", "touchmark/a.svg")).toBe("<svg/>");
    expect(await readBranchFile(work, "nope", "x")).toBeNull();
  });
});

describe("run", () => {
  beforeAll(setup);
  afterAll(() => rmSync(root, { recursive: true, force: true }));

  test("end to end: svgs, history and README", async () => {
    const f = github();
    const result = await run({ inputs, fonts, env: env(), fetch: f.impl, now: new Date("2026-12-01T06:00:00Z") });
    expect(result.components).toContain("header");
    expect(result.components).toContain("project-engine");

    git(work, "fetch", "origin");
    const files = git(work, "ls-tree", "-r", "--name-only", "origin/touchmark").split("\n");
    expect(files).toContain("touchmark/header-dark.svg");
    expect(files).toContain("touchmark/header-light.svg");
    expect(files).toContain("touchmark/project-engine-dark.svg");
    const history = JSON.parse(git(work, "show", "origin/touchmark:touchmark/history.json"));
    expect(history.length).toBe(1);

    const readme = readFileSync(join(work, "README.md"), "utf8");
    expect(readme).toContain("https://raw.githubusercontent.com/ada/ada/touchmark/touchmark/header-dark.svg");
    expect(readme).toContain("project-engine-light.svg");
    expect(git(work, "log", "-1", "--format=%s", "origin/main")).toContain("touchmark");

    const again = await run({ inputs, fonts, env: env(), fetch: github().impl, now: new Date("2026-12-01T18:00:00Z") });
    expect(again.readmeChanged).toBe(false);
    git(work, "fetch", "origin");
    expect(JSON.parse(git(work, "show", "origin/touchmark:touchmark/history.json")).length).toBe(1);
  }, 60_000);

  test("pull_request runs publish cards but never push the README", async () => {
    writeFileSync(join(work, "README.md"), readFileSync(join(work, "README.md"), "utf8") + "\n<!-- touchmark:maintainer -->\n<!-- /touchmark -->\n");
    const r = await run({ inputs, fonts, env: env({ GITHUB_EVENT_NAME: "pull_request", GITHUB_REF_NAME: "7/merge" }), fetch: github().impl, now: new Date("2026-12-02T06:00:00Z") });
    expect(r.readmeChanged).toBe(false);
    expect(r.warnings.some((w) => w.includes("pull_request"))).toBe(true);
    expect(git(root, "--git-dir", origin, "branch", "--list", "7/merge")).toBe("");
  }, 60_000);

  test("a README without any markers produces a warning", async () => {
    writeFileSync(join(work, "README.md"), "# Plain readme\n");
    const r = await run({ inputs, fonts, env: env(), fetch: github().impl, now: new Date("2026-12-03T06:00:00Z") });
    expect(r.readmeChanged).toBe(false);
    expect(r.warnings.some((w) => w.includes("no touchmark markers"))).toBe(true);
  }, 60_000);
});
