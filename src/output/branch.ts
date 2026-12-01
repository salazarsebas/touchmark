import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

export const BOT = ["-c", "user.name=github-actions[bot]", "-c", "user.email=41898282+github-actions[bot]@users.noreply.github.com"];
export const OUTPUT_DIR = "touchmark";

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

function fetchBranch(cwd: string, branch: string): boolean {
  return tryGit(cwd, ["fetch", "--quiet", "origin", `+refs/heads/${branch}:refs/remotes/origin/${branch}`]) !== null;
}

/** Reads a file from the remote branch, or null when the branch or file does not exist. */
export async function readBranchFile(cwd: string, branch: string, path: string): Promise<string | null> {
  if (!fetchBranch(cwd, branch)) return null;
  return tryGit(cwd, ["show", `origin/${branch}:${path}`]);
}

export interface PublishOptions {
  branch: string;
  /** Paths relative to the touchmark/ folder on the branch. */
  files: Record<string, string>;
  message: string;
  cwd: string;
}

/** Commits files under touchmark/ on the output branch and pushes without force. Returns false when nothing changed. */
export async function publishFiles(o: PublishOptions): Promise<boolean> {
  const tmp = mkdtempSync(join(tmpdir(), "touchmark-"));
  const exists = fetchBranch(o.cwd, o.branch);
  try {
    if (exists) {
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
    git(tmp, ["push", "--quiet", "origin", `HEAD:refs/heads/${o.branch}`]);
    return true;
  } finally {
    tryGit(o.cwd, ["worktree", "remove", "--force", tmp]);
    rmSync(tmp, { recursive: true, force: true });
  }
}

/** Commits a single file on the current checkout and pushes it to `ref`. */
export function commitFile(cwd: string, path: string, message: string, ref: string): void {
  git(cwd, ["add", path]);
  git(cwd, [...BOT, "commit", "--quiet", "-m", message]);
  git(cwd, ["push", "--quiet", "origin", `HEAD:refs/heads/${ref}`]);
}
