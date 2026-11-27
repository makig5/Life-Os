import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import path from "node:path";
import { describe, expect, it } from "vitest";
import * as schema from "./schema";
import { seed } from "./seed";

describe("seed", () => {
  it("creates exactly one Personal project, even when run twice", () => {
    const db = drizzle(new Database(":memory:"), { schema });
    migrate(db, { migrationsFolder: path.join(__dirname, "..", "migrations") });
    seed(db);
    seed(db);
    const rows = db.select().from(schema.project).all();
    expect(rows).toHaveLength(1);
    expect(rows[0]?.name).toBe("Personal");
  });
});
