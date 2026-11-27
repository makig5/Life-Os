import { sql } from "drizzle-orm";
import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { ulid } from "ulid";

// Shared columns: ULID id + timestamps (stored as UTC ISO strings).
const id = () => text("id").primaryKey().$defaultFn(() => ulid());
const createdAt = () => text("created_at").notNull().default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ','now'))`);
const updatedAt = () =>
  text("updated_at")
    .notNull()
    .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ','now'))`)
    .$onUpdateFn(() => new Date().toISOString());

export const project = sqliteTable("project", {
  id: id(),
  name: text("name").notNull(),
  kind: text("kind", { enum: ["study", "project", "personal"] }).notNull().default("project"),
  colour: text("colour").notNull().default("#6366f1"),
  status: text("status", { enum: ["active", "paused", "done"] }).notNull().default("active"),
  description: text("description"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

/** A to-do. Dates are local (Europe/Amsterdam) calendar days, "YYYY-MM-DD". */
export const task = sqliteTable("task", {
  id: id(),
  title: text("title").notNull(),
  notes: text("notes"),
  projectId: text("project_id").references(() => project.id, { onDelete: "set null" }),
  status: text("status", { enum: ["todo", "doing", "done", "dropped"] }).notNull().default("todo"),
  /** Deadline day. */
  dueOn: text("due_on"),
  /** Day you plan to work on it. */
  scheduledFor: text("scheduled_for"),
  priority: integer("priority"),
  estimateMin: integer("estimate_min"),
  completedAt: text("completed_at"),
  source: text("source", { enum: ["whatsapp", "web", "import:google-tasks"] }).notNull().default("web"),
  /** Id in the source system, used to make imports safe to run again. */
  sourceRef: text("source_ref").unique(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

/** An event the app owns. `start`/`end` are UTC ISO; all-day events use "YYYY-MM-DD" (end exclusive). */
export const event = sqliteTable("event", {
  id: id(),
  title: text("title").notNull(),
  start: text("start").notNull(),
  end: text("end").notNull(),
  allDay: integer("all_day", { mode: "boolean" }).notNull().default(false),
  location: text("location"),
  projectId: text("project_id").references(() => project.id, { onDelete: "set null" }),
  notes: text("notes"),
  source: text("source", { enum: ["app", "import:google-calendar"] }).notNull().default("app"),
  sourceRef: text("source_ref").unique(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

/** A Google calendar shown read-only on top of the app's own events (timetables, new invites). */
export const timetableCalendar = sqliteTable("timetable_calendar", {
  id: id(),
  googleCalendarId: text("google_calendar_id").notNull().unique(),
  label: text("label").notNull(),
  institution: text("institution", { enum: ["RUG", "TUD", "other"] }).notNull().default("other"),
  visible: integer("visible", { mode: "boolean" }).notNull().default(true),
  projectId: text("project_id").references(() => project.id, { onDelete: "set null" }),
  /** Google's colour for the calendar, used when it has no project. */
  colour: text("colour"),
  lastSyncedAt: text("last_synced_at"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

/** Read-only cache of a timetable calendar. Replaced on every refresh; never edited. */
export const timetableEvent = sqliteTable("timetable_event", {
  id: id(),
  calendarId: text("calendar_id")
    .notNull()
    .references(() => timetableCalendar.id, { onDelete: "cascade" }),
  googleEventId: text("google_event_id").notNull(),
  title: text("title").notNull(),
  start: text("start").notNull(),
  end: text("end").notNull(),
  allDay: integer("all_day", { mode: "boolean" }).notNull().default(false),
  location: text("location"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

/** The one connected Google account and its OAuth tokens. */
export const googleAccount = sqliteTable("google_account", {
  id: id(),
  email: text("email").notNull().unique(),
  name: text("name"),
  scopes: text("scopes").notNull(),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  expiryDate: integer("expiry_date"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export type Project = typeof project.$inferSelect;
export type GoogleAccount = typeof googleAccount.$inferSelect;
export type Task = typeof task.$inferSelect;
export type Event = typeof event.$inferSelect;
export type TimetableCalendar = typeof timetableCalendar.$inferSelect;
export type TimetableEvent = typeof timetableEvent.$inferSelect;
