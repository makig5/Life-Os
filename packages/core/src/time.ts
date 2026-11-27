import { addDays as addDaysToDate, differenceInCalendarDays, format, parseISO } from "date-fns";
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";

/** Everything is shown in this time zone; times are stored in UTC. */
export const TZ = "Europe/Amsterdam";

/** A local calendar day, "YYYY-MM-DD". */
export type Day = string;

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isDay(value: string): value is Day {
  return DAY_RE.test(value);
}

/** Today in Amsterdam. */
export function today(now: Date = new Date()): Day {
  return formatInTimeZone(now, TZ, "yyyy-MM-dd");
}

export function addDays(day: Day, n: number): Day {
  return format(addDaysToDate(parseISO(day), n), "yyyy-MM-dd");
}

export function daysBetween(from: Day, to: Day): number {
  return differenceInCalendarDays(parseISO(to), parseISO(from));
}

/** Monday of the week that contains `day`. */
export function weekStart(day: Day): Day {
  const weekday = (parseISO(day).getDay() + 6) % 7; // Monday = 0
  return addDays(day, -weekday);
}

/** UTC instant where the local day starts. */
export function dayStartUtc(day: Day): string {
  return fromZonedTime(`${day}T00:00:00`, TZ).toISOString();
}

/** Local day + "HH:mm" in Amsterdam → UTC ISO. */
export function localToUtc(day: Day, time: string): string {
  return fromZonedTime(`${day}T${time}:00`, TZ).toISOString();
}

/** The local day of a UTC instant. */
export function dayOf(isoUtc: string): Day {
  return formatInTimeZone(parseISO(isoUtc), TZ, "yyyy-MM-dd");
}

/** "14:30" in Amsterdam. */
export function timeOf(isoUtc: string): string {
  return formatInTimeZone(parseISO(isoUtc), TZ, "HH:mm");
}

/** "Fri 27 Nov" */
export function shortDay(day: Day): string {
  return format(parseISO(day), "EEE d MMM");
}

/** "Friday 27 November" */
export function longDay(day: Day): string {
  return format(parseISO(day), "EEEE d MMMM");
}

/** ISO week number (week 48, …). */
export function weekNumber(day: Day): number {
  return Number(format(parseISO(day), "I"));
}

/** Good morning / afternoon / evening, by Amsterdam time. */
export function greeting(now: Date = new Date()): string {
  const hour = Number(formatInTimeZone(now, TZ, "H"));
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}
