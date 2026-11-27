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
