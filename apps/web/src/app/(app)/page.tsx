import {
  addDays,
  dayOf,
  deadlinesInRange,
  getSchedule,
  greeting,
  itemsOnDay,
  listProjects,
  listTasks,
  longDay,
  shortDay,
  today,
} from "@life-os/core";
import { getConnectedAccount } from "@life-os/google";
import Link from "next/link";
import { Suspense } from "react";
import { AddTaskForm } from "@/components/forms";
import { ScheduleBlock, TaskRow, timeLabel } from "@/components/items";
import { db } from "@/lib/db";
import { card, cardTitle, link, muted, pageTitle } from "@/lib/ui";

async function Today() {
  const database = await db();
  const day = today();
  const projects = listProjects(database, { includeInactive: true });
  const byId = new Map(projects.map((p) => [p.id, p]));
  const schedule = itemsOnDay(getSchedule(database, day, addDays(day, 1)), day);
  const tasks = listTasks(database, "today", { day });
  const doneToday = listTasks(database, "done", { day }).filter((t) => t.completedAt && dayOf(t.completedAt) === day);
  const deadlines = deadlinesInRange(database, addDays(day, 1), addDays(day, 15));
  const now = new Date().toISOString();
  const connected = Boolean(getConnectedAccount(database));

  return (
    <>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className={muted}>{longDay(day)}</p>
          <h1 className={`${pageTitle} mt-1`}>{greeting()}</h1>
        </div>
      </header>

      {!connected && (
        <p className="rounded-xl bg-blue-50 px-4 py-3 text-[13px] text-blue-950">
          Google isn&apos;t connected yet. <Link href="/connections" className="font-semibold underline">Connect it</Link> to import your calendar and tasks.
        </p>
      )}

      <div className="grid items-start gap-5 [grid-template-columns:repeat(auto-fit,minmax(min(100%,340px),1fr))]">
        <section className={card}>
          <div className="flex items-baseline justify-between">
            <h2 className={cardTitle}>Schedule</h2>
            <Link href="/week" className={link}>Open week</Link>
          </div>
          {schedule.length === 0 && <p className={muted}>Nothing on the calendar today.</p>}
          {schedule.map((item) => {
            const isNow = !item.allDay && item.start <= now && item.end > now;
            return (
              <div key={`${item.kind}-${item.id}`} className="flex items-stretch gap-3.5">
                <span className="w-[88px] shrink-0 pt-2 text-zinc-600 tabular-nums">
                  {timeLabel(item)}
                  {isNow && <span className="mt-1 block w-fit rounded-full bg-teal-700 px-2 text-[11px] font-semibold text-white">Now</span>}
                </span>
                <div className="min-w-0 flex-1">
                  <ScheduleBlock item={item} />
                </div>
              </div>
            );
          })}
        </section>

        <section className={card}>
          <div className="flex items-baseline justify-between">
            <h2 className={cardTitle}>Tasks for today</h2>
            <span className="text-[13px] text-zinc-600">
              {doneToday.length} done · {tasks.length} open
            </span>
          </div>
          <AddTaskForm projects={projects} scheduledFor={day} placeholder="Add a task for today" />
          <div>
            {tasks.length === 0 && <p className={`${muted} py-2`}>Nothing planned or due today.</p>}
            {tasks.map((t) => (
              <TaskRow key={t.id} task={t} project={t.projectId ? byId.get(t.projectId) : null} day={day} />
            ))}
          </div>
          <Link href="/tasks" className={link}>All tasks</Link>
        </section>

        <section className={card}>
          <h2 className={cardTitle}>Coming up</h2>
          {deadlines.length === 0 && <p className={muted}>No deadlines in the next two weeks.</p>}
          {deadlines.map((t) => {
            const [weekday, date] = shortDay(t.dueOn!).split(" ");
            const p = t.projectId ? byId.get(t.projectId) : null;
            return (
              <Link key={t.id} href={`/tasks/${t.id}`} className="flex items-center gap-3 rounded-lg hover:bg-zinc-50">
                <span className="w-12 shrink-0 rounded-[10px] bg-zinc-100 py-1.5 text-center">
                  <span className="block text-[11px] font-semibold text-zinc-600 uppercase">{weekday}</span>
                  <span className="block text-lg font-semibold">{date}</span>
                </span>
                <span className="flex min-w-0 flex-col">
                  <span className="font-semibold">{t.title}</span>
                  <span className="text-xs text-zinc-600">{p?.name ?? "No project"} · deadline</span>
                </span>
              </Link>
            );
          })}
        </section>
      </div>
    </>
  );
}

export default function TodayPage() {
  return (
    <Suspense fallback={<p className={muted}>Loading today…</p>}>
      <Today />
    </Suspense>
  );
}
