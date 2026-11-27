import Database from "better-sqlite3";
import { drizzle, type BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import path from "node:path";
import { dataDir } from "./paths";
import * as schema from "./schema";

export type DB = BetterSQLite3Database<typeof schema>;

const globalForDb = globalThis as unknown as { __lifeOsDb?: DB };

/** One shared connection per process (survives Next.js hot reloads). */
export function getDb(): DB {
  if (!globalForDb.__lifeOsDb) {
    const sqlite = new Database(path.join(dataDir(), "life-os.sqlite"));
    sqlite.pragma("journal_mode = WAL");
    sqlite.pragma("foreign_keys = ON");
    globalForDb.__lifeOsDb = drizzle(sqlite, { schema });
  }
  return globalForDb.__lifeOsDb;
}
