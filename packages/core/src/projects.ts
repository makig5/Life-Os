import { project, type DB, type Project } from "@life-os/db";
import { asc, eq } from "drizzle-orm";
import { z } from "zod";

/** Colours offered for projects. Each passes 4.5:1 contrast on its light tint. */
export const PROJECT_COLOURS = [
  "#4f46e5", // indigo
  "#ea580c", // orange
  "#0d9488", // teal
  "#db2777", // pink
  "#16a34a", // green
  "#0284c7", // sky
  "#ca8a04", // amber
  "#7c3aed", // violet
] as const;

export const projectInput = z.object({
  name: z.string().trim().min(1, "Give the project a name.").max(80),
  kind: z.enum(["study", "project", "personal"]).default("project"),
  colour: z.string().regex(/^#[0-9a-f]{6}$/i, "Pick a colour."),
  status: z.enum(["active", "paused", "done"]).default("active"),
  description: z
    .string()
    .trim()
    .max(2000)
    .optional()
    .transform((v) => v || null),
});
export type ProjectInput = z.input<typeof projectInput>;

export function listProjects(db: DB, opts: { includeInactive?: boolean } = {}): Project[] {
  const rows = db.select().from(project).orderBy(asc(project.name)).all();
  const sorted = rows.sort((a, b) => Number(a.kind === "personal") - Number(b.kind === "personal"));
  return opts.includeInactive ? sorted : sorted.filter((p) => p.status === "active");
}

export function getProject(db: DB, id: string): Project | null {
  return db.select().from(project).where(eq(project.id, id)).get() ?? null;
}

export function findProjectByName(db: DB, name: string): Project | null {
  const wanted = name.trim().toLowerCase();
  return listProjects(db, { includeInactive: true }).find((p) => p.name.toLowerCase() === wanted) ?? null;
}

export function createProject(db: DB, input: ProjectInput): Project {
  const values = projectInput.parse(input);
  return db.insert(project).values(values).returning().get();
}

export function updateProject(db: DB, id: string, input: ProjectInput): Project {
  const values = projectInput.parse(input);
  const existing = getProject(db, id);
  if (!existing) throw new Error("Project not found.");
  // There is always exactly one Personal project.
  if (existing.kind === "personal") values.kind = "personal";
  else if (values.kind === "personal") values.kind = "project";
  return db.update(project).set(values).where(eq(project.id, id)).returning().get();
}

/** Deletes a project. Its tasks and events stay, without a project. */
export function deleteProject(db: DB, id: string): void {
  const existing = getProject(db, id);
  if (!existing) return;
  if (existing.kind === "personal") throw new Error("The Personal project can't be deleted.");
  db.delete(project).where(eq(project.id, id)).run();
}

/** Picks a colour not used yet by an active project. */
export function nextColour(db: DB): string {
  const used = new Set(listProjects(db).map((p) => p.colour.toLowerCase()));
  return PROJECT_COLOURS.find((c) => !used.has(c)) ?? PROJECT_COLOURS[0];
}
