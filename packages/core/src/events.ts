import { event, type DB, type Event } from "@life-os/db";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { addDays, isDay, localToUtc } from "./time";

const time = z.string().regex(/^\d{2}:\d{2}$/, "Use a time like 14:30.");

/** What the event form sends. Times are Amsterdam local time. */
export const eventInput = z
  .object({
    title: z.string().trim().min(1, "Give the event a name.").max(300),
    day: z.string().refine(isDay, "Pick a date."),
    allDay: z.boolean().default(false),
    startTime: time.optional(),
    endTime: time.optional(),
    location: z
      .string()
      .trim()
      .max(300)
      .optional()
      .transform((v) => v || null),
    projectId: z
      .string()
      .optional()
      .transform((v) => v || null),
    notes: z
      .string()
      .trim()
      .max(5000)
      .optional()
      .transform((v) => v || null),
  })
  .refine((v) => v.allDay || (v.startTime && v.endTime), {
    message: "Give a start and end time, or tick All day.",
    path: ["startTime"],
  });
export type EventInput = z.input<typeof eventInput>;

function toRow(input: EventInput) {
  const v = eventInput.parse(input);
  if (v.allDay) {
    return { ...pick(v), allDay: true, start: v.day, end: addDays(v.day, 1) };
  }
  const start = localToUtc(v.day, v.startTime!);
  let end = localToUtc(v.day, v.endTime!);
  // An end before the start means the event runs past midnight.
  if (end <= start) end = localToUtc(addDays(v.day, 1), v.endTime!);
  return { ...pick(v), allDay: false, start, end };
}

function pick(v: z.output<typeof eventInput>) {
  return { title: v.title, location: v.location, projectId: v.projectId, notes: v.notes };
}

export function getEvent(db: DB, id: string): Event | null {
  return db.select().from(event).where(eq(event.id, id)).get() ?? null;
}

export function createEvent(db: DB, input: EventInput): Event {
  return db
    .insert(event)
    .values({ ...toRow(input), source: "app" })
    .returning()
    .get();
}

export function updateEvent(db: DB, id: string, input: EventInput): Event {
  if (!getEvent(db, id)) throw new Error("Event not found.");
  return db.update(event).set(toRow(input)).where(eq(event.id, id)).returning().get();
}

export function deleteEvent(db: DB, id: string): void {
  db.delete(event).where(eq(event.id, id)).run();
}
