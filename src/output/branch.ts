import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

export const BOT = ["-c", "user.name=github-actions[bot]", "-c", "user.email=41898282+github-actions[bot]@users.noreply.github.com"];
export const OUTPUT_DIR = "touchmark";
const ATTEMPTS = 3;
const HEADER_KEY = "http.https://github.com/.extraheader";

/**
 * Git config args that authenticate remote operations with the action's token.
 * The empty value first clears any header inherited from actions/checkout, so git never sends two Authorization headers.
 */
export function gitAuthArgs(token: string): string[] {
  if (!token) return [];
  const basic = Buffer.from(`x-access-token:${token}`).toString("base64");
  return ["-c", `${HEADER_KEY}=`, "-c", `${HEADER_KEY}=AUTHORIZATION: basic ${basic}`];
}

function git(cwd: string, args: string[]): string {
  return execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
}

function tryGit(cwd: string, args: string[]): string | null {
  try {
    return git(cwd, args);
  } catch {
    return null;
  }
}

function fetchBranch(cwd: string, branch: string, auth: string[]): boolean {
  return tryGit(cwd, [...auth, "fetch", "--quiet", "origin", `+refs/heads/${branch}:refs/remotes/origin/${branch}`]) !== null;
}

/**
 * Reads a file from the remote branch. Returns null when the branch or the file does not exist,
 * and throws when the remote cannot be reached, so a transient failure never looks like an empty history.
 */
export async function readBranchFile(cwd: string, branch: string, path: string, token = ""): Promise<string | null> {
  const auth = gitAuthArgs(token);
  const heads = tryGit(cwd, [...auth, "ls-remote", "--heads", "origin", `refs/heads/${branch}`]);
  if (heads === null) throw new Error(`Could not reach the remote to read ${branch}:${path}; stopping so existing history is not overwritten.`);
  if (heads === "") return null;
  if (!fetchBranch(cwd, branch, auth)) throw new Error(`Could not fetch ${branch}; stopping so existing history is not overwritten.`);
  return tryGit(cwd, ["show", `origin/${branch}:${path}`]);
}

export interface PublishOptions {
  branch: string;
  /** Paths relative to the touchmark/ folder on the branch. */
  files: Record<string, string>;
  message: string;
  cwd: string;
  token?: string;
}

/**
 * Commits files under touchmark/ on the output branch and pushes without force.
 * If someone else updated the branch in the meantime, it rebuilds the commit on top of theirs and tries again.
 * Returns false when nothing changed.
 */
export async function publishFiles(o: PublishOptions): Promise<boolean> {
  const auth = gitAuthArgs(o.token ?? "");
  let lastError: unknown;
  for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
    const tmp = mkdtempSync(join(tmpdir(), "touchmark-"));
    try {
      if (fetchBranch(o.cwd, o.branch, auth)) {
        git(o.cwd, ["worktree", "add", "--quiet", "--detach", tmp, `origin/${o.branch}`]);
      } else {
        git(o.cwd, ["worktree", "add", "--quiet", "--detach", tmp]);
        git(tmp, ["checkout", "--quiet", "--orphan", o.branch]);
        git(tmp, ["rm", "-rf", "--quiet", "--ignore-unmatch", "."]);
      }
      for (const [path, content] of Object.entries(o.files)) {
        const full = join(tmp, OUTPUT_DIR, path);
        mkdirSync(dirname(full), { recursive: true });
        writeFileSync(full, content);
      }
      git(tmp, ["add", OUTPUT_DIR]);
      if (tryGit(tmp, ["diff", "--cached", "--quiet"]) !== null) return false;
      git(tmp, [...BOT, "commit", "--quiet", "-m", o.message]);
      try {
        git(tmp, [...auth, "push", "--quiet", "origin", `HEAD:refs/heads/${o.branch}`]);
        return true;
      } catch (e) {
        lastError = e;
      }
    } finally {
      tryGit(o.cwd, ["worktree", "remove", "--force", tmp]);
      rmSync(tmp, { recursive: true, force: true });
    }
  }
  throw new Error(`Could not push ${o.branch} after ${ATTEMPTS} attempts: ${(lastError as Error)?.message ?? lastError}`);
}

/** Commits one file on the current checkout and pushes it to `ref`, rebasing onto concurrent changes if needed. */
export function commitFile(cwd: string, path: string, message: string, ref: string, token = ""): void {
  const auth = gitAuthArgs(token);
  git(cwd, ["add", path]);
  git(cwd, [...BOT, "commit", "--quiet", "-m", message]);
  let lastError: unknown;
  for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
    try {
      git(cwd, [...auth, "push", "--quiet", "origin", `HEAD:refs/heads/${ref}`]);
      return;
    } catch (e) {
      lastError = e;
      git(cwd, [...auth, ...BOT, "pull", "--quiet", "--rebase", "origin", ref]);
    }
  }
  throw new Error(`Could not push ${path} to ${ref} after ${ATTEMPTS} attempts: ${(lastError as Error)?.message ?? lastError}`);
}
