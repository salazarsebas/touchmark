import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { execFileSync } from "node:child_process";
import { chmodSync, existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { commitFile, gitAuthArgs, publishFiles, readBranchFile } from "../src/output/branch";

const git = (cwd: string, ...args: string[]) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "-c", "init.defaultBranch=main", ...args], { cwd, encoding: "utf8" }).trim();

let root: string;
let origin: string;
let work: string;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "tm-git-"));
  origin = join(root, "origin.git");
  work = join(root, "work");
  git(root, "init", "--bare", origin);
  git(root, "clone", origin, work);
  writeFileSync(join(work, "README.md"), "# hi\n");
  git(work, "add", ".");
  git(work, "commit", "-m", "init");
  git(work, "push", "origin", "HEAD:main");
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

/** A pre-push hook that, once, pushes a conflicting commit to `ref` from another clone, so our push is rejected. */
function raceOnce(ref: string) {
  const other = join(root, "other");
  const marker = join(root, "raced");
  const hook = join(work, ".git", "hooks", "pre-push");
  const file = `race-${ref}.txt`;
  writeFileSync(
    hook,
    [
      "#!/bin/sh",
      `[ -f "${marker}" ] && exit 0`,
      `touch "${marker}"`,
      `rm -rf "${other}"`,
      `git clone -q "${origin}" "${other}" 2>/dev/null`,
      `cd "${other}"`,
      `git checkout -q "${ref}" 2>/dev/null || git checkout -q --orphan "${ref}"`,
      `echo race > ${file}`,
      `git add . && git -c user.name=o -c user.email=o@o commit -qm race && git push -q origin HEAD:refs/heads/${ref}`,
      "exit 0",
      "",
    ].join("\n"),
  );
  chmodSync(hook, 0o755);
  return { marker, file };
}

describe("git robustness", () => {
  test("output branch push is retried after a concurrent update", async () => {
    await publishFiles({ branch: "touchmark", files: { "a.svg": "1" }, message: "m", cwd: work });
    const race = raceOnce("touchmark");
    expect(await publishFiles({ branch: "touchmark", files: { "a.svg": "2" }, message: "m", cwd: work })).toBe(true);
    expect(existsSync(race.marker)).toBe(true);
    git(work, "fetch", "origin");
    const files = git(work, "ls-tree", "-r", "--name-only", "origin/touchmark").split("\n");
    expect(files).toContain(race.file);
    expect(git(work, "show", "origin/touchmark:touchmark/a.svg")).toBe("2");
  });

  test("README push rebases and retries after a concurrent update", () => {
    const race = raceOnce("main");
    writeFileSync(join(work, "README.md"), "# updated\n");
    commitFile(work, "README.md", "docs: update", "main");
    expect(existsSync(race.marker)).toBe(true);
    git(work, "fetch", "origin");
    expect(git(work, "show", "origin/main:README.md")).toBe("# updated");
    expect(git(work, "show", `origin/main:${race.file}`)).toBe("race");
  });

  test("an unreachable remote is an error, not an empty history", async () => {
    git(work, "remote", "set-url", "origin", join(root, "missing.git"));
    await expect(readBranchFile(work, "touchmark", "touchmark/history.json")).rejects.toThrow();
  });

  test("a missing branch on a reachable remote reads as null", async () => {
    expect(await readBranchFile(work, "nope", "x")).toBeNull();
  });

  test("auth args reset inherited headers and send the action token", () => {
    const args = gitAuthArgs("tok");
    const b64 = Buffer.from("x-access-token:tok").toString("base64");
    expect(args).toEqual(["-c", "http.https://github.com/.extraheader=", "-c", `http.https://github.com/.extraheader=AUTHORIZATION: basic ${b64}`]);
    expect(gitAuthArgs("")).toEqual([]);
  });
});
