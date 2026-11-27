import { countTasks, listProjects, listTasks, today, type TaskFilter } from "@life-os/core";
import Link from "next/link";
import { Suspense } from "react";
import { AddTaskForm } from "@/components/forms";
import { TaskRow } from "@/components/items";
import { db } from "@/lib/db";
import { muted, pageTitle } from "@/lib/ui";

const TABS: [TaskFilter, string][] = [
  ["open", "All open"],
  ["today", "Today"],
  ["upcoming", "Upcoming"],
  ["nodate", "No date"],
  ["done", "Done"],
];

type Search = Promise<{ tab?: string }>;

async function Tasks({ searchParams }: { searchParams: Search }) {
  const { tab: requested } = await searchParams;
  const tab = TABS.find(([key]) => key === requested)?.[0] ?? "open";
  const database = await db();
  const day = today();
  const projects = listProjects(database, { includeInactive: true });
  const byId = new Map(projects.map((p) => [p.id, p]));
  const counts = countTasks(database, { day });
  const tasks = listTasks(database, tab, { day });

  return (
    <>
      <AddTaskForm projects={listProjects(database)} placeholder="Add a task, e.g. Call landlord" />
      <nav aria-label="Filter tasks" className="flex flex-wrap gap-1.5">
        {TABS.map(([key, label]) => {
          const active = key === tab;
          return (
            <Link
              key={key}
              href={key === "open" ? "/tasks" : `/tasks?tab=${key}`}
              aria-current={active ? "page" : undefined}
              className={`inline-flex min-h-10 items-center gap-1 rounded-full border px-3.5 font-medium ${
                active ? "border-zinc-900 bg-zinc-900 text-white" : "border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-50"
              }`}
            >
              {label} <span className="opacity-75">{counts[key]}</span>
            </Link>
          );
        })}
      </nav>
      <section className="rounded-2xl border border-zinc-200 bg-white px-5 py-1">
        {tasks.length === 0 && <p className={`${muted} py-6 text-center`}>Nothing here.</p>}
        {tasks.map((t) => (
          <TaskRow key={t.id} task={t} project={t.projectId ? byId.get(t.projectId) : null} day={day} showSource />
        ))}
      </section>
    </>
  );
}

export default function TasksPage({ searchParams }: { searchParams: Search }) {
  return (
    <div className="flex max-w-[980px] flex-col gap-5">
      <header className="flex flex-col gap-1">
        <h1 className={pageTitle}>Tasks</h1>
        <p className={muted}>Everything you need to do, across all projects.</p>
      </header>
      <Suspense fallback={<p className={muted}>Loading tasks…</p>}>
        <Tasks searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
