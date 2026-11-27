import { event, project, timetableCalendar, timetableEvent, type DB } from "@life-os/db";
import { and, eq, gt, lt, or } from "drizzle-orm";
import type { SQLiteColumn } from "drizzle-orm/sqlite-core";
import { type Day, dayOf, dayStartUtc } from "./time";

/** Neutral colour for items without a project. */
export const NO_PROJECT_COLOUR = "#71717a";

export type ScheduleItem = {
  id: string;
  /** "event": the app's own, editable. "overlay": a read-only Google calendar. */
  kind: "event" | "overlay";
  title: string;
  start: string;
  end: string;
  allDay: boolean;
  location: string | null;
  projectId: string | null;
  projectName: string | null;
  colour: string;
  /** For overlay items: the calendar's label. */
  calendar: string | null;
};

type TimedColumns = { start: SQLiteColumn; end: SQLiteColumn; allDay: SQLiteColumn };

/**
 * Rows overlapping [from, to). Timed rows store UTC instants, all-day rows store days,
 * so each kind is compared with the matching bounds.
 */
function inRange(t: TimedColumns, from: Day, to: Day) {
  return or(
    and(eq(t.allDay, false), lt(t.start, dayStartUtc(to)), gt(t.end, dayStartUtc(from))),
    and(eq(t.allDay, true), lt(t.start, to), gt(t.end, from)),
  );
}

/** Everything on the calendar in [from, to): own events plus visible read-only calendars. */
export function getSchedule(db: DB, from: Day, to: Day): ScheduleItem[] {

  const own = db
    .select({ e: event, p: project })
    .from(event)
    .leftJoin(project, eq(event.projectId, project.id))
    .where(inRange(event, from, to))
    .all()
    .map(
      ({ e, p }): ScheduleItem => ({
        id: e.id,
        kind: "event",
        title: e.title,
        start: e.start,
        end: e.end,
        allDay: e.allDay,
        location: e.location,
        projectId: e.projectId,
        projectName: p?.name ?? null,
        colour: p?.colour ?? NO_PROJECT_COLOUR,
        calendar: null,
      }),
    );

  const overlay = db
    .select({ e: timetableEvent, c: timetableCalendar, p: project })
    .from(timetableEvent)
    .innerJoin(timetableCalendar, eq(timetableEvent.calendarId, timetableCalendar.id))
    .leftJoin(project, eq(timetableCalendar.projectId, project.id))
    .where(and(eq(timetableCalendar.visible, true), inRange(timetableEvent, from, to)))
    .all()
    .map(
      ({ e, c, p }): ScheduleItem => ({
        id: e.id,
        kind: "overlay",
        title: e.title,
        start: e.start,
        end: e.end,
        allDay: e.allDay,
        location: e.location,
        projectId: c.projectId,
        projectName: p?.name ?? null,
        colour: p?.colour ?? c.colour ?? NO_PROJECT_COLOUR,
        calendar: c.label,
      }),
    );

  return [...own, ...overlay].sort(compareItems);
}

/** All-day items first, then by start time, then by title. */
export function compareItems(a: ScheduleItem, b: ScheduleItem): number {
  if (a.allDay !== b.allDay) return a.allDay ? -1 : 1;
  return a.start.localeCompare(b.start) || a.title.localeCompare(b.title);
}

/** Items that touch the given local day. */
export function itemsOnDay(items: ScheduleItem[], day: Day): ScheduleItem[] {
  return items.filter((i) => {
    if (i.allDay) return i.start <= day && i.end > day;
    const startDay = dayOf(i.start);
    // An event ending exactly at midnight doesn't spill into the next day.
    const endDay = dayOf(new Date(Date.parse(i.end) - 1).toISOString());
    return startDay <= day && endDay >= day;
  });
}
