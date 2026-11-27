import { task, type DB, type Task } from "@life-os/db";
import { and, asc, desc, eq, inArray, isNull, lte, sql } from "drizzle-orm";
import { z } from "zod";
import { type Day, isDay, today } from "./time";

const optionalDay = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v ? v : null))
  .refine((v) => v === null || isDay(v), "Use a date like 2026-12-05.");

const optionalId = z
  .string()
  .optional()
  .transform((v) => v || null);

export const taskInput = z.object({
  title: z.string().trim().min(1, "Write what needs doing.").max(300),
  notes: z
    .string()
    .trim()
    .max(5000)
    .optional()
    .transform((v) => v || null),
  projectId: optionalId,
  dueOn: optionalDay,
  scheduledFor: optionalDay,
  status: z.enum(["todo", "doing", "done", "dropped"]).default("todo"),
});
export type TaskInput = z.input<typeof taskInput>;

export function getTask(db: DB, id: string): Task | null {
  return db.select().from(task).where(eq(task.id, id)).get() ?? null;
}

export function createTask(db: DB, input: TaskInput, source: Task["source"] = "web"): Task {
  const values = taskInput.parse(input);
  return db
    .insert(task)
    .values({ ...values, source, completedAt: values.status === "done" ? new Date().toISOString() : null })
    .returning()
    .get();
}

export function updateTask(db: DB, id: string, input: TaskInput): Task {
  const values = taskInput.parse(input);
  const existing = getTask(db, id);
  if (!existing) throw new Error("Task not found.");
  const completedAt =
    values.status === "done" ? (existing.completedAt ?? new Date().toISOString()) : null;
  return db.update(task).set({ ...values, completedAt }).where(eq(task.id, id)).returning().get();
}

export function setTaskDone(db: DB, id: string, done: boolean): void {
  db.update(task)
    .set({ status: done ? "done" : "todo", completedAt: done ? new Date().toISOString() : null })
    .where(eq(task.id, id))
    .run();
}

export function deleteTask(db: DB, id: string): void {
  db.delete(task).where(eq(task.id, id)).run();
}

const open = inArray(task.status, ["todo", "doing"]);

/** The day a task belongs to: when you plan it, else when it's due. */
const planDay = sql<string | null>`coalesce(${task.scheduledFor}, ${task.dueOn})`;

export type TaskFilter = "open" | "today" | "upcoming" | "nodate" | "done";

export function listTasks(db: DB, filter: TaskFilter, opts: { projectId?: string; day?: Day } = {}): Task[] {
  const day = opts.day ?? today();
  const byProject = opts.projectId ? eq(task.projectId, opts.projectId) : undefined;
  const where = {
    open,
    // Planned or due today, plus anything overdue.
    today: and(open, lte(planDay, day)),
    upcoming: and(open, sql`${planDay} > ${day}`),
    nodate: and(open, isNull(task.scheduledFor), isNull(task.dueOn)),
    done: eq(task.status, "done"),
  }[filter];
  const order =
    filter === "done"
      ? [desc(task.completedAt)]
      : [sql`${planDay} is null`, asc(planDay), asc(task.createdAt)];
  return db
    .select()
    .from(task)
    .where(and(where, byProject))
    .orderBy(...order)
    .limit(filter === "done" ? 200 : 1000)
    .all();
}

export function countTasks(db: DB, opts: { day?: Day; projectId?: string } = {}): Record<TaskFilter, number> {
  const filters: TaskFilter[] = ["open", "today", "upcoming", "nodate", "done"];
  return Object.fromEntries(filters.map((f) => [f, listTasks(db, f, opts).length])) as Record<TaskFilter, number>;
}

/** Open tasks planned or due inside [from, to). Used by the week view. */
export function tasksInRange(db: DB, from: Day, to: Day): Task[] {
  return db
    .select()
    .from(task)
    .where(and(open, sql`${planDay} >= ${from}`, sql`${planDay} < ${to}`))
    .orderBy(asc(planDay))
    .all();
}

/** Open tasks with a deadline inside [from, to). Used by "Coming up". */
export function deadlinesInRange(db: DB, from: Day, to: Day): Task[] {
  return db
    .select()
    .from(task)
    .where(and(open, sql`${task.dueOn} >= ${from}`, sql`${task.dueOn} < ${to}`))
    .orderBy(asc(task.dueOn))
    .all();
}
