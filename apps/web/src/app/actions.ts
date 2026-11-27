"use server";

import {
  createEvent,
  createProject,
  createTask,
  deleteEvent,
  deleteProject,
  deleteTask,
  findProjectByName,
  nextColour,
  setTaskDone,
  updateEvent,
  updateProject,
  updateTask,
} from "@life-os/core";
import { getDb } from "@life-os/db";
import {
  authorizedClient,
  calendarImportWindow,
  disconnect,
  fetchEvents,
  fetchTaskLists,
  importEvents,
  importTasks,
  listCalendars,
  refreshOverlay,
  refreshOverlays,
  removeOverlay,
  saveOverlay,
  setOverlayVisible,
} from "@life-os/google";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ZodError } from "zod";
import { requireLogin } from "@/lib/auth";

/** What a form action returns: an error to show, or a message after success. */
export type FormState = { error?: string; message?: string; at?: number };

function str(form: FormData, key: string): string | undefined {
  const v = form.get(key);
  return typeof v === "string" ? v : undefined;
}

function problem(err: unknown): FormState {
  if (err instanceof ZodError) return { error: err.issues[0]?.message ?? "Please check the form." };
  return { error: err instanceof Error ? err.message : String(err) };
}

function done(message?: string): FormState {
  revalidatePath("/", "layout");
  return { message, at: Date.now() };
}

function google() {
  const auth = authorizedClient(getDb());
  if (!auth) throw new Error("Connect Google first (Connections page).");
  return auth;
}

// ---------- Projects ----------

function projectFields(form: FormData) {
  return {
    name: str(form, "name") ?? "",
    kind: (str(form, "kind") ?? "project") as "study" | "project" | "personal",
    colour: str(form, "colour") ?? "",
    status: (str(form, "status") ?? "active") as "active" | "paused" | "done",
    description: str(form, "description"),
  };
}

export async function createProjectAction(_: FormState, form: FormData): Promise<FormState> {
  await requireLogin();
  let id: string;
  try {
    id = createProject(getDb(), projectFields(form)).id;
  } catch (err) {
    return problem(err);
  }
  revalidatePath("/", "layout");
  redirect(`/projects/${id}`);
}

export async function updateProjectAction(id: string, _: FormState, form: FormData): Promise<FormState> {
  await requireLogin();
  try {
    updateProject(getDb(), id, projectFields(form));
    return done("Saved.");
  } catch (err) {
    return problem(err);
  }
}

export async function deleteProjectAction(id: string): Promise<void> {
  await requireLogin();
  deleteProject(getDb(), id);
  revalidatePath("/", "layout");
  redirect("/projects");
}

// ---------- Tasks ----------

function taskFields(form: FormData) {
  return {
    title: str(form, "title") ?? "",
    notes: str(form, "notes"),
    projectId: str(form, "projectId"),
    dueOn: str(form, "dueOn"),
    scheduledFor: str(form, "scheduledFor"),
    status: (str(form, "status") ?? "todo") as "todo" | "doing" | "done" | "dropped",
  };
}

export async function createTaskAction(_: FormState, form: FormData): Promise<FormState> {
  await requireLogin();
  try {
    const t = createTask(getDb(), taskFields(form));
    return done(`Added “${t.title}”.`);
  } catch (err) {
    return problem(err);
  }
}

export async function updateTaskAction(id: string, _: FormState, form: FormData): Promise<FormState> {
  await requireLogin();
  try {
    updateTask(getDb(), id, taskFields(form));
  } catch (err) {
    return problem(err);
  }
  revalidatePath("/", "layout");
  redirect(str(form, "back") || "/tasks");
}

export async function toggleTaskAction(id: string, isDone: boolean): Promise<void> {
  await requireLogin();
  setTaskDone(getDb(), id, isDone);
  revalidatePath("/", "layout");
}

export async function deleteTaskAction(id: string): Promise<void> {
  await requireLogin();
  deleteTask(getDb(), id);
  revalidatePath("/", "layout");
  redirect("/tasks");
}

// ---------- Events ----------

function eventFields(form: FormData) {
  return {
    title: str(form, "title") ?? "",
    day: str(form, "day") ?? "",
    allDay: form.get("allDay") === "on",
    startTime: str(form, "startTime") || undefined,
    endTime: str(form, "endTime") || undefined,
    location: str(form, "location"),
    projectId: str(form, "projectId"),
    notes: str(form, "notes"),
  };
}

export async function createEventAction(_: FormState, form: FormData): Promise<FormState> {
  await requireLogin();
  const fields = eventFields(form);
  try {
    createEvent(getDb(), fields);
  } catch (err) {
    return problem(err);
  }
  revalidatePath("/", "layout");
  redirect(`/week?start=${fields.day}`);
}

export async function updateEventAction(id: string, _: FormState, form: FormData): Promise<FormState> {
  await requireLogin();
  const fields = eventFields(form);
  try {
    updateEvent(getDb(), id, fields);
  } catch (err) {
    return problem(err);
  }
  revalidatePath("/", "layout");
  redirect(`/week?start=${fields.day}`);
}

export async function deleteEventAction(id: string, day: string): Promise<void> {
  await requireLogin();
  deleteEvent(getDb(), id);
  revalidatePath("/", "layout");
  redirect(`/week?start=${day}`);
}

// ---------- Read-only calendars ----------

export async function toggleOverlayAction(id: string, visible: boolean): Promise<void> {
  await requireLogin();
  setOverlayVisible(getDb(), id, visible);
  revalidatePath("/", "layout");
}

export async function saveOverlayAction(_: FormState, form: FormData): Promise<FormState> {
  await requireLogin();
  const db = getDb();
  const googleCalendarId = str(form, "googleCalendarId") ?? "";
  try {
    if (form.get("show") !== "on") {
      removeOverlay(db, googleCalendarId);
      return done("Hidden.");
    }
    const cal = saveOverlay(db, {
      googleCalendarId,
      label: str(form, "label")?.trim() || googleCalendarId,
      institution: (str(form, "institution") ?? "other") as "RUG" | "TUD" | "other",
      projectId: str(form, "projectId") || null,
      colour: str(form, "colour") || null,
    });
    const count = await refreshOverlay(db, google(), cal);
    return done(`Showing ${count} events.`);
  } catch (err) {
    return problem(err);
  }
}

export async function refreshOverlaysAction(_: FormState): Promise<FormState> {
  await requireLogin();
  try {
    const { refreshed, failed } = await refreshOverlays(getDb(), google());
    if (failed.length) return { error: `Refreshed ${refreshed}; failed: ${failed.map((f) => f.label).join(", ")}.` };
    return done(`Refreshed ${refreshed} calendars.`);
  } catch (err) {
    return problem(err);
  }
}

// ---------- One-time import ----------

export async function importCalendarAction(_: FormState): Promise<FormState> {
  await requireLogin();
  const db = getDb();
  try {
    const auth = google();
    const primary = (await listCalendars(auth)).find((c) => c.primary);
    if (!primary) throw new Error("No primary calendar found.");
    const { from, to } = calendarImportWindow();
    const result = importEvents(db, await fetchEvents(auth, primary.id, from, to), { dryRun: false });
    // The primary calendar now also shows new invites, read-only.
    const overlay = saveOverlay(db, {
      googleCalendarId: primary.id,
      label: "New invites",
      institution: "other",
      projectId: null,
      colour: primary.colour,
    });
    await refreshOverlay(db, auth, overlay);
    return done(`Imported ${result.added} events (${result.alreadyImported} were already here).`);
  } catch (err) {
    return problem(err);
  }
}

export async function importTasksAction(_: FormState, form: FormData): Promise<FormState> {
  await requireLogin();
  const db = getDb();
  try {
    const lists = await fetchTaskLists(google());
    const projectFor: Record<string, string | null> = {};
    for (const list of lists) {
      const choice = str(form, `map:${list.id}`) ?? "";
      if (choice === "new") {
        const existing = findProjectByName(db, list.title);
        projectFor[list.id] =
          existing?.id ?? createProject(db, { name: list.title, colour: nextColour(db) }).id;
      } else {
        projectFor[list.id] = choice || null;
      }
    }
    const result = importTasks(db, lists, {
      dryRun: false,
      projectFor,
      includeDone: form.get("includeDone") === "on",
    });
    return done(`Imported ${result.added} tasks (${result.alreadyImported} were already here).`);
  } catch (err) {
    return problem(err);
  }
}

export async function disconnectGoogle(): Promise<void> {
  await requireLogin();
  disconnect(getDb());
  revalidatePath("/", "layout");
}
