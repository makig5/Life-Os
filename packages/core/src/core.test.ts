import { createMemoryDb, migrateAndSeed, type DB } from "@life-os/db";
import { beforeEach, describe, expect, it } from "vitest";
import { createEvent } from "./events";
import { createProject, deleteProject, listProjects } from "./projects";
import { getSchedule, itemsOnDay } from "./schedule";
import { createTask, listTasks, setTaskDone } from "./tasks";
import { dayOf, dayStartUtc, localToUtc, timeOf, today, weekStart } from "./time";

let db: DB;
beforeEach(() => {
  db = createMemoryDb();
  migrateAndSeed(db);
});

describe("time", () => {
  it("converts Amsterdam local time to UTC across summer and winter time", () => {
    expect(localToUtc("2026-07-01", "09:00")).toBe("2026-07-01T07:00:00.000Z");
    expect(localToUtc("2026-11-27", "09:00")).toBe("2026-11-27T08:00:00.000Z");
    expect(timeOf("2026-11-27T08:00:00.000Z")).toBe("09:00");
    expect(dayStartUtc("2026-11-27")).toBe("2026-11-26T23:00:00.000Z");
  });

  it("knows the local day of late-evening UTC times", () => {
    expect(dayOf("2026-11-27T23:30:00.000Z")).toBe("2026-11-28");
    expect(today(new Date("2026-11-27T23:30:00.000Z"))).toBe("2026-11-28");
  });

  it("starts weeks on Monday", () => {
    expect(weekStart("2026-11-27")).toBe("2026-11-23");
    expect(weekStart("2026-11-23")).toBe("2026-11-23");
    expect(weekStart("2026-11-29")).toBe("2026-11-23");
  });
});

describe("tasks", () => {
  it("puts overdue and today's tasks under Today, later ones under Upcoming", () => {
    const day = "2026-11-27";
    createTask(db, { title: "Overdue", dueOn: "2026-11-20" });
    createTask(db, { title: "Planned today", scheduledFor: day });
    createTask(db, { title: "Later", dueOn: "2026-12-05" });
    createTask(db, { title: "Someday" });
    const done = createTask(db, { title: "Done today", scheduledFor: day });
    setTaskDone(db, done.id, true);

    expect(listTasks(db, "today", { day }).map((t) => t.title)).toEqual(["Overdue", "Planned today"]);
    expect(listTasks(db, "upcoming", { day }).map((t) => t.title)).toEqual(["Later"]);
    expect(listTasks(db, "nodate", { day }).map((t) => t.title)).toEqual(["Someday"]);
    expect(listTasks(db, "done", { day }).map((t) => t.title)).toEqual(["Done today"]);
  });

  it("rejects an empty title", () => {
    expect(() => createTask(db, { title: "  " })).toThrow();
  });
});

describe("projects", () => {
  it("keeps Personal last and refuses to delete it", () => {
    createProject(db, { name: "Thesis", kind: "study", colour: "#4f46e5" });
    expect(listProjects(db).map((p) => p.name)).toEqual(["Thesis", "Personal"]);
    const personal = listProjects(db).find((p) => p.kind === "personal")!;
    expect(() => deleteProject(db, personal.id)).toThrow();
  });

  it("keeps a deleted project's tasks, without a project", () => {
    const p = createProject(db, { name: "Side thing", colour: "#ea580c" });
    createTask(db, { title: "Loose end", projectId: p.id });
    deleteProject(db, p.id);
    expect(listTasks(db, "open")[0]?.projectId).toBeNull();
  });
});

describe("schedule", () => {
  it("shows an event running past midnight on both days, and all-day events on their day", () => {
    createEvent(db, { title: "Night train", day: "2026-11-27", startTime: "22:00", endTime: "06:00" });
    createEvent(db, { title: "Holiday", day: "2026-11-28", allDay: true });
    const items = getSchedule(db, "2026-11-23", "2026-11-30");
    expect(itemsOnDay(items, "2026-11-27").map((i) => i.title)).toEqual(["Night train"]);
    expect(itemsOnDay(items, "2026-11-28").map((i) => i.title)).toEqual(["Holiday", "Night train"]);
    expect(itemsOnDay(items, "2026-11-29")).toEqual([]);
  });

  it("does not show an event that ends at midnight on the next day", () => {
    createEvent(db, { title: "Evening", day: "2026-11-27", startTime: "20:00", endTime: "00:00" });
    const items = getSchedule(db, "2026-11-23", "2026-11-30");
    expect(itemsOnDay(items, "2026-11-28")).toEqual([]);
  });
});
