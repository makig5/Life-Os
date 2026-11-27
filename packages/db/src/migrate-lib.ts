import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import path from "node:path";
import type { DB } from "./client";
import { repoRoot } from "./paths";
import { seed } from "./seed";

/** Applies any new migrations and seeds defaults. Safe to call on every start. */
export function migrateAndSeed(db: DB): void {
  migrate(db, { migrationsFolder: path.join(repoRoot(), "packages", "db", "migrations") });
  seed(db);
}
