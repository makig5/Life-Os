import { eq } from "drizzle-orm";
import type { DB } from "./client";
import { project } from "./schema";

/** Makes sure the "Personal" project exists. Safe to run many times. */
export function seed(db: DB): void {
  const existing = db.select().from(project).where(eq(project.kind, "personal")).get();
  if (!existing) {
    db.insert(project).values({ name: "Personal", kind: "personal", colour: "#10b981" }).run();
  }
}
