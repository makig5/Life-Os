import { event, timetableCalendar, timetableEvent, type DB, type TimetableCalendar } from "@life-os/db";
import { addDays, today } from "@life-os/core";
import { and, eq, isNotNull, lt, or, isNull } from "drizzle-orm";
import type { Auth } from "googleapis";
import { fetchEvents, type MappedEvent } from "./calendar-import";

/** How often read-only calendars are refreshed. */
export const REFRESH_EVERY_MS = 6 * 60 * 60 * 1000;

/** A refresh keeps one month back and six months ahead. */
export function overlayWindow(now = new Date()) {
  const t = today(now);
  return { from: addDays(t, -30), to: addDays(t, 183) };
}

export type OverlayInput = {
  googleCalendarId: string;
  label: string;
  institution: "RUG" | "TUD" | "other";
  projectId: string | null;
  colour: string | null;
};

export function listOverlays(db: DB): TimetableCalendar[] {
  return db.select().from(timetableCalendar).orderBy(timetableCalendar.label).all();
}

/** Marks a Google calendar as a read-only overlay, or updates its settings. */
export function saveOverlay(db: DB, input: OverlayInput): TimetableCalendar {
  return db
    .insert(timetableCalendar)
    .values(input)
    .onConflictDoUpdate({
      target: timetableCalendar.googleCalendarId,
      set: { label: input.label, institution: input.institution, projectId: input.projectId },
    })
    .returning()
    .get();
}

/** Stops showing a calendar; its cached events go with it. */
export function removeOverlay(db: DB, googleCalendarId: string): void {
  db.delete(timetableCalendar).where(eq(timetableCalendar.googleCalendarId, googleCalendarId)).run();
}

export function setOverlayVisible(db: DB, id: string, visible: boolean): void {
  db.update(timetableCalendar).set({ visible }).where(eq(timetableCalendar.id, id)).run();
}

/**
 * Replaces the cached events of one calendar. For the primary calendar, events that were
 * imported into the app are left out, so only new invites show.
 */
export function replaceOverlayEvents(db: DB, cal: TimetableCalendar, events: MappedEvent[]): number {
  const imported = new Set(
    db
      .select({ ref: event.sourceRef })
      .from(event)
      .where(and(eq(event.source, "import:google-calendar"), isNotNull(event.sourceRef)))
      .all()
      .map((r) => r.ref),
  );
  const keep = events.filter((e) => !imported.has(e.sourceRef));
  db.transaction((tx) => {
    tx.delete(timetableEvent).where(eq(timetableEvent.calendarId, cal.id)).run();
    for (const e of keep) {
      tx.insert(timetableEvent)
        .values({
          calendarId: cal.id,
          googleEventId: e.sourceRef,
          title: e.title,
          start: e.start,
          end: e.end,
          allDay: e.allDay,
          location: e.location,
        })
        .run();
    }
    tx.update(timetableCalendar)
      .set({ lastSyncedAt: new Date().toISOString() })
      .where(eq(timetableCalendar.id, cal.id))
      .run();
  });
  return keep.length;
}

export async function refreshOverlay(db: DB, auth: Auth.OAuth2Client, cal: TimetableCalendar): Promise<number> {
  const { from, to } = overlayWindow();
  const events = await fetchEvents(auth, cal.googleCalendarId, from, to);
  return replaceOverlayEvents(db, cal, events);
}

/** Refreshes every overlay (or only those older than 6 hours). Errors are reported per calendar. */
export async function refreshOverlays(
  db: DB,
  auth: Auth.OAuth2Client,
  opts: { onlyStale?: boolean } = {},
): Promise<{ refreshed: number; failed: { label: string; error: string }[] }> {
  const staleBefore = new Date(Date.now() - REFRESH_EVERY_MS).toISOString();
  const cals = opts.onlyStale
    ? db
        .select()
        .from(timetableCalendar)
        .where(or(isNull(timetableCalendar.lastSyncedAt), lt(timetableCalendar.lastSyncedAt, staleBefore)))
        .all()
    : listOverlays(db);
  const failed: { label: string; error: string }[] = [];
  let refreshed = 0;
  for (const cal of cals) {
    try {
      await refreshOverlay(db, auth, cal);
      refreshed++;
    } catch (err) {
      failed.push({ label: cal.label, error: err instanceof Error ? err.message : String(err) });
    }
  }
  return { refreshed, failed };
}
