import { createMemoryDb, event, migrateAndSeed, task, timetableEvent, type DB } from "@life-os/db";
import { getSchedule } from "@life-os/core";
import { beforeEach, describe, expect, it } from "vitest";
import events from "./fixtures/calendar-events.json";
import lists from "./fixtures/task-lists.json";
import { importEvents, mapGoogleEvent, type MappedEvent } from "./calendar-import";
import { importTasks, mapGoogleTask, type GoogleTaskList } from "./tasks-import";
import { replaceOverlayEvents, saveOverlay } from "./timetables";

let db: DB;
beforeEach(() => {
  db = createMemoryDb();
  migrateAndSeed(db);
});

const mappedEvents = events.map(mapGoogleEvent).filter((e): e is MappedEvent => e !== null);
const taskLists: GoogleTaskList[] = lists.map((l) => ({
  id: l.id,
  title: l.title,
  tasks: l.items.map(mapGoogleTask).filter((t) => t !== null),
}));

describe("mapGoogleEvent", () => {
  it("keeps real events and leaves out cancelled, declined and working-location ones", () => {
    expect(mappedEvents.map((e) => e.sourceRef)).toEqual([
      "evt-timed",
      "evt-allday",
      "evt-recurring_20261130T080000Z",
      "evt-untitled",
    ]);
  });

  it("stores timed events in UTC and all-day events as days", () => {
    const [timed, allDay, gym, untitled] = mappedEvents;
    expect(timed).toMatchObject({ start: "2026-11-27T10:30:00.000Z", end: "2026-11-27T11:00:00.000Z", allDay: false });
    expect(allDay).toMatchObject({ start: "2026-12-05", end: "2026-12-06", allDay: true });
    expect(gym?.title).toBe("Gym");
    expect(untitled?.title).toBe("(no title)");
  });
});

describe("importEvents", () => {
  it("dry run changes nothing", () => {
    const result = importEvents(db, mappedEvents, { dryRun: true });
    expect(result).toEqual({ found: 4, added: 4, alreadyImported: 0 });
    expect(db.select().from(event).all()).toHaveLength(0);
  });

  it("is safe to run twice", () => {
    importEvents(db, mappedEvents, { dryRun: false });
    const again = importEvents(db, mappedEvents, { dryRun: false });
    expect(again).toEqual({ found: 4, added: 0, alreadyImported: 4 });
    const rows = db.select().from(event).all();
    expect(rows).toHaveLength(4);
    expect(rows.every((r) => r.source === "import:google-calendar" && r.projectId)).toBe(true);
  });
});

describe("mapGoogleTask", () => {
  it("leaves out empty and deleted tasks and keeps the due date", () => {
    expect(taskLists[0]?.tasks.map((t) => t.sourceRef)).toEqual(["t1", "t2", "t3"]);
    expect(taskLists[1]?.tasks.map((t) => t.sourceRef)).toEqual(["t4"]);
    expect(taskLists[0]?.tasks[0]).toMatchObject({ dueOn: "2026-12-05", status: "todo" });
    expect(taskLists[0]?.tasks[2]).toMatchObject({ status: "done", completedAt: "2026-10-01T09:00:00.000Z" });
  });
});

describe("importTasks", () => {
  it("maps each list to its project, skips done tasks when asked, and is safe to run twice", () => {
    const projectFor = { "list-thesis": null, "list-personal": null };
    const first = importTasks(db, taskLists, { dryRun: false, projectFor, includeDone: false });
    expect(first).toEqual({ found: 4, added: 3, alreadyImported: 0, skippedDone: 1 });
    const second = importTasks(db, taskLists, { dryRun: false, projectFor, includeDone: true });
    expect(second).toEqual({ found: 4, added: 1, alreadyImported: 3, skippedDone: 0 });
    expect(db.select().from(task).all()).toHaveLength(4);
  });

  it("dry run changes nothing", () => {
    importTasks(db, taskLists, { dryRun: true, projectFor: {}, includeDone: true });
    expect(db.select().from(task).all()).toHaveLength(0);
  });
});

describe("read-only calendars", () => {
  it("replaces cached events on refresh and leaves out events already imported", () => {
    importEvents(db, mappedEvents.slice(0, 1), { dryRun: false });
    const cal = saveOverlay(db, { googleCalendarId: "me@example.com", label: "Invites", institution: "other", projectId: null, colour: null });
    expect(replaceOverlayEvents(db, cal, mappedEvents)).toBe(3);
    expect(replaceOverlayEvents(db, cal, mappedEvents.slice(1, 2))).toBe(1);
    expect(db.select().from(timetableEvent).all()).toHaveLength(1);
  });

  it("shows overlay events in the schedule, marked read-only", () => {
    const cal = saveOverlay(db, { googleCalendarId: "tud", label: "Crowd Computing", institution: "TUD", projectId: null, colour: "#0d9488" });
    replaceOverlayEvents(db, cal, mappedEvents.slice(0, 1));
    importEvents(db, mappedEvents.slice(2, 3), { dryRun: false });
    const items = getSchedule(db, "2026-11-23", "2026-12-07");
    expect(items.map((i) => [i.title, i.kind])).toEqual([
      ["Supervisor check-in", "overlay"],
      ["Gym", "event"],
    ]);
    expect(items[0]?.colour).toBe("#0d9488");
  });
});
