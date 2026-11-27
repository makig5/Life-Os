import { task, type DB } from "@life-os/db";
import { inArray } from "drizzle-orm";
import { google, type Auth, type tasks_v1 } from "googleapis";

import { z } from "zod";

export type MappedTask = {
  sourceRef: string;
  title: string;
  notes: string | null;
  dueOn: string | null;
  status: "todo" | "done";
  completedAt: string | null;
};

export type GoogleTaskList = { id: string; title: string; tasks: MappedTask[] };

const googleTask = z.object({
  id: z.string(),
  title: z.string().nullish(),
  notes: z.string().nullish(),
  status: z.string().nullish(),
  due: z.string().nullish(),
  completed: z.string().nullish(),
  deleted: z.boolean().nullish(),
});

/** Turns one Google task into a row, or null when it should be left out. */
export function mapGoogleTask(raw: tasks_v1.Schema$Task): MappedTask | null {
  const parsed = googleTask.safeParse(raw);
  if (!parsed.success) return null;
  const t = parsed.data;
  const title = t.title?.trim();
  if (t.deleted || !title) return null;
  const done = t.status === "completed";
  return {
    sourceRef: t.id,
    title,
    notes: t.notes?.trim() || null,
    // Google keeps only the date of a due time, as midnight UTC.
    dueOn: t.due ? t.due.slice(0, 10) : null,
    status: done ? "done" : "todo",
    completedAt: done ? (t.completed ?? null) : null,
  };
}

/** All task lists with all their tasks (completed ones included). */
export async function fetchTaskLists(auth: Auth.OAuth2Client): Promise<GoogleTaskList[]> {
  const api = google.tasks({ version: "v1", auth });
  const { data } = await api.tasklists.list({ maxResults: 100 });
  const lists: GoogleTaskList[] = [];
  for (const l of data.items ?? []) {
    if (!l.id) continue;
    const tasks: MappedTask[] = [];
    let pageToken: string | undefined;
    do {
      const res = await api.tasks.list({
        tasklist: l.id,
        maxResults: 100,
        showCompleted: true,
        showHidden: true,
        pageToken,
      });
      for (const raw of res.data.items ?? []) {
        const mapped = mapGoogleTask(raw);
        if (mapped) tasks.push(mapped);
      }
      pageToken = res.data.nextPageToken ?? undefined;
    } while (pageToken);
    lists.push({ id: l.id, title: l.title ?? "Untitled list", tasks });
  }
  return lists;
}

export type TaskImportResult = { found: number; added: number; alreadyImported: number; skippedDone: number };

/**
 * One-time import of Google Tasks into the app. `projectFor` maps a list id to a project id.
 * Safe to run again: tasks already imported (same Google id) are left as they are.
 */
export function importTasks(
  db: DB,
  lists: GoogleTaskList[],
  opts: { dryRun: boolean; projectFor: Record<string, string | null>; includeDone: boolean },
): TaskImportResult {
  const all = lists.flatMap((l) => l.tasks.map((t) => ({ ...t, listId: l.id })));
  const refs = all.map((t) => t.sourceRef);
  const existing = new Set<string>();
  for (let i = 0; i < refs.length; i += 500) {
    db.select({ ref: task.sourceRef })
      .from(task)
      .where(inArray(task.sourceRef, refs.slice(i, i + 500)))
      .all()
      .forEach((r) => r.ref && existing.add(r.ref));
  }
  const notImported = all.filter((t) => !existing.has(t.sourceRef));
  const fresh = notImported.filter((t) => opts.includeDone || t.status !== "done");

  if (!opts.dryRun && fresh.length > 0) {
    db.transaction((tx) => {
      for (const { listId, ...t } of fresh) {
        tx.insert(task)
          .values({ ...t, projectId: opts.projectFor[listId] ?? null, source: "import:google-tasks" })
          .onConflictDoNothing()
          .run();
      }
    });
  }
  return {
    found: all.length,
    added: fresh.length,
    alreadyImported: existing.size,
    skippedDone: notImported.length - fresh.length,
  };
}
