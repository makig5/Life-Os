import { existsSync, mkdirSync } from "node:fs";
import path from "node:path";

/** Walks up from the current folder to the repo root (the folder with pnpm-workspace.yaml). */
function findRepoRoot(start: string): string {
  let dir = start;
  for (;;) {
    if (existsSync(path.join(dir, "pnpm-workspace.yaml"))) return dir;
    const parent = path.dirname(dir);
    if (parent === dir) return start;
    dir = parent;
  }
}

/** Folder for personal data (database, tokens, WhatsApp auth). Never committed. */
export function dataDir(): string {
  const dir = process.env.LIFE_OS_DATA_DIR ?? path.join(findRepoRoot(process.cwd()), "data");
  mkdirSync(dir, { recursive: true });
  return dir;
}

export function repoRoot(): string {
  return findRepoRoot(process.cwd());
}
