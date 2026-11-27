import {
  addDays,
  getSchedule,
  isDay,
  itemsOnDay,
  listProjects,
  NO_PROJECT_COLOUR,
  shortDay,
  tasksInRange,
  today,
  weekNumber,
  weekStart,
} from "@life-os/core";
import { listOverlays } from "@life-os/google";
import Link from "next/link";
import { Suspense } from "react";
import { ScheduleBlock } from "@/components/items";
import { OverlayChip } from "@/components/toggles";
import { db } from "@/lib/db";
import { button, buttonSecondary, link, muted, pageTitle } from "@/lib/ui";

type Search = Promise<{ start?: string }>;

async function Week({ searchParams }: { searchParams: Search }) {
  const { start: requested } = await searchParams;
  const database = await db();
  const now = today();
  const start = weekStart(requested && isDay(requested) ? requested : now);
  const end = addDays(start, 7);
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));

  const projects = new Map(listProjects(database, { includeInactive: true }).map((p) => [p.id, p]));
  const overlays = listOverlays(database);
  const items = getSchedule(database, start, end);
  const tasks = tasksInRange(database, start, end);

  return (
    <>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className={muted}>Week {weekNumber(start)}</p>
          <h1 className={`${pageTitle} mt-1`}>
            {shortDay(start).slice(4)} – {shortDay(addDays(end, -1)).slice(4)}
          </h1>
        </div>
        <nav aria-label="Change week" className="flex flex-wrap gap-2">
          <Link href={`/week?start=${addDays(start, -7)}`} aria-label="Previous week" className={`${buttonSecondary} min-w-11 px-0`}>
            ‹
          </Link>
          <Link href="/week" className={buttonSecondary}>This week</Link>
          <Link href={`/week?start=${end}`} aria-label="Next week" className={`${buttonSecondary} min-w-11 px-0`}>
            ›
          </Link>
          <Link href={`/events/new?day=${start <= now && now < end ? now : start}`} className={button}>New event</Link>
        </nav>
      </header>

      <section aria-label="Read-only calendars" className="flex flex-wrap items-center gap-2">
        <span className="mr-1 text-[13px] font-semibold text-zinc-600">Read-only calendars:</span>
        {overlays.length === 0 && <span className="text-[13px] text-zinc-600">none yet.</span>}
        {overlays.map((c) => (
          <OverlayChip
            key={c.id}
            id={c.id}
            label={c.label}
            visible={c.visible}
            colour={(c.projectId && projects.get(c.projectId)?.colour) || c.colour || NO_PROJECT_COLOUR}
          />
        ))}
        <Link href="/connections#calendars" className={`${link} ml-1`}>Manage calendars</Link>
      </section>

      <div className="overflow-x-auto rounded-2xl border border-zinc-200 bg-white">
        <div className="grid min-w-[940px] grid-cols-7">
          {days.map((d) => {
            const isToday = d === now;
            const dayTasks = tasks.filter((t) => (t.scheduledFor ?? t.dueOn) === d);
            return (
              <div key={d} className={`flex min-h-[640px] flex-col gap-2 border-r border-zinc-100 px-2 pt-3 pb-4 last:border-r-0 ${isToday ? "bg-indigo-50/50" : ""}`}>
                <div className="flex items-baseline gap-1.5 border-b border-zinc-100 px-1 pb-1.5">
                  <span className="text-xs font-semibold text-zinc-600 uppercase">{shortDay(d).slice(0, 3)}</span>
                  <span className={`text-xl font-semibold ${isToday ? "text-indigo-700" : ""}`}>{Number(d.slice(8))}</span>
                  {isToday && <span className="sr-only">(today)</span>}
                </div>
                {itemsOnDay(items, d).map((item) => (
                  <ScheduleBlock key={`${item.kind}-${item.id}`} item={item} compact />
                ))}
                {dayTasks.map((t) => (
                  <Link key={t.id} href={`/tasks/${t.id}`} className="flex items-start gap-1.5 rounded px-1.5 py-1 text-xs text-zinc-700 hover:bg-zinc-50">
                    <span aria-hidden="true" className="mt-0.5 size-3 shrink-0 rounded-[3px] border-[1.5px] border-zinc-400" />
                    <span>
                      {t.title}
                      {t.dueOn === d && !t.scheduledFor && <span className="text-red-700"> · due</span>}
                    </span>
                  </Link>
                ))}
              </div>
            );
          })}
        </div>
      </div>
      <p className="text-xs text-zinc-600">
        Dashed blocks come from read-only calendars (your timetables and new invites) and can&apos;t be edited here. Small squares are tasks planned or due that day.
      </p>
    </>
  );
}

export default function WeekPage({ searchParams }: { searchParams: Search }) {
  return (
    <Suspense fallback={<p className={muted}>Loading week…</p>}>
      <Week searchParams={searchParams} />
    </Suspense>
  );
}
