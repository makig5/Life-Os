import { event, project, type DB } from "@life-os/db";
import { addDays, dayStartUtc, today } from "@life-os/core";
import { eq, inArray } from "drizzle-orm";
import { google, type Auth, type calendar_v3 } from "googleapis";

import { z } from "zod";

export type GoogleCalendarInfo = {
  id: string;
  summary: string;
  primary: boolean;
  colour: string | null;
};

/** All calendars in the account (own, subscribed, imported timetables). */
export async function listCalendars(auth: Auth.OAuth2Client): Promise<GoogleCalendarInfo[]> {
  const api = google.calendar({ version: "v3", auth });
  const out: GoogleCalendarInfo[] = [];
  let pageToken: string | undefined;
  do {
    const { data } = await api.calendarList.list({ maxResults: 250, pageToken, showHidden: true });
    for (const c of data.items ?? []) {
      if (!c.id) continue;
      out.push({
        id: c.id,
        summary: c.summaryOverride ?? c.summary ?? c.id,
        primary: Boolean(c.primary),
        colour: c.backgroundColor ?? null,
      });
    }
    pageToken = data.nextPageToken ?? undefined;
  } while (pageToken);
  return out.sort((a, b) => Number(b.primary) - Number(a.primary) || a.summary.localeCompare(b.summary));
}

/** The shape of a Google event we keep. */
export type MappedEvent = {
  sourceRef: string;
  title: string;
  start: string;
  end: string;
  allDay: boolean;
  location: string | null;
  notes: string | null;
};

const googleEvent = z.object({
  id: z.string(),
  status: z.string().nullish(),
  eventType: z.string().nullish(),
  summary: z.string().nullish(),
  description: z.string().nullish(),
  location: z.string().nullish(),
  start: z.object({ date: z.string().nullish(), dateTime: z.string().nullish() }).nullish(),
  end: z.object({ date: z.string().nullish(), dateTime: z.string().nullish() }).nullish(),
  attendees: z.array(z.object({ self: z.boolean().nullish(), responseStatus: z.string().nullish() })).nullish(),
});

/** Event types that aren't real appointments. */
const SKIPPED_TYPES = new Set(["workingLocation", "outOfOffice", "focusTime"]);

/** Turns one Google event into a row, or null when it should be left out. */
export function mapGoogleEvent(raw: calendar_v3.Schema$Event): MappedEvent | null {
  const parsed = googleEvent.safeParse(raw);
  if (!parsed.success) return null;
  const e = parsed.data;
  if (e.status === "cancelled") return null;
  if (e.eventType && SKIPPED_TYPES.has(e.eventType)) return null;
  if (e.attendees?.some((a) => a.self && a.responseStatus === "declined")) return null;

  const allDay = Boolean(e.start?.date);
  const start = allDay ? e.start?.date : e.start?.dateTime && new Date(e.start.dateTime).toISOString();
  const end = allDay ? e.end?.date : e.end?.dateTime && new Date(e.end.dateTime).toISOString();
  if (!start || !end) return null;

  return {
    sourceRef: e.id,
    title: e.summary?.trim() || "(no title)",
    start,
    end,
    allDay,
    location: e.location?.trim() || null,
    notes: e.description?.trim() || null,
  };
}

/** Every event in [from, to), recurring ones expanded into single occurrences. */
export async function fetchEvents(
  auth: Auth.OAuth2Client,
  calendarId: string,
  from: string,
  to: string,
): Promise<MappedEvent[]> {
  const api = google.calendar({ version: "v3", auth });
  const out: MappedEvent[] = [];
  let pageToken: string | undefined;
  do {
    const { data } = await api.events.list({
      calendarId,
      timeMin: dayStartUtc(from),
      timeMax: dayStartUtc(to),
      singleEvents: true,
      orderBy: "startTime",
      maxResults: 2500,
      pageToken,
    });
    for (const raw of data.items ?? []) {
      const mapped = mapGoogleEvent(raw);
      if (mapped) out.push(mapped);
    }
    pageToken = data.nextPageToken ?? undefined;
  } while (pageToken);
  return out;
}

/** The import covers one year back and two years ahead. */
export function calendarImportWindow(now = new Date()) {
  const t = today(now);
  return { from: addDays(t, -365), to: addDays(t, 730) };
}

export type CalendarImportResult = { found: number; added: number; alreadyImported: number };

/**
 * One-time import of the primary calendar into the app's own events.
 * Safe to run again: events already imported (same Google id) are left as they are,
 * so edits made in the app are kept.
 */
export function importEvents(
  db: DB,
  events: MappedEvent[],
  opts: { dryRun: boolean; projectId?: string | null },
): CalendarImportResult {
  const refs = events.map((e) => e.sourceRef);
  const existing = new Set<string>();
  for (let i = 0; i < refs.length; i += 500) {
    const chunk = refs.slice(i, i + 500);
    db.select({ ref: event.sourceRef })
      .from(event)
      .where(inArray(event.sourceRef, chunk))
      .all()
      .forEach((r) => r.ref && existing.add(r.ref));
  }
  const fresh = events.filter((e) => !existing.has(e.sourceRef));

  if (!opts.dryRun && fresh.length > 0) {
    const projectId = opts.projectId ?? personalProjectId(db);
    db.transaction((tx) => {
      for (const e of fresh) {
        tx.insert(event)
          .values({ ...e, projectId, source: "import:google-calendar" })
          .onConflictDoNothing()
          .run();
      }
    });
  }
  return { found: events.length, added: fresh.length, alreadyImported: existing.size };
}

function personalProjectId(db: DB): string | null {
  return db.select({ id: project.id }).from(project).where(eq(project.kind, "personal")).get()?.id ?? null;
}
