import { findProjectByName, listProjects, shortDay, timeOf, dayOf } from "@life-os/core";
import type { DB, Project } from "@life-os/db";
import {
  authorizedClient,
  calendarImportWindow,
  checkConnection,
  fetchEvents,
  fetchTaskLists,
  importEvents,
  importTasks,
  listCalendars,
  listOverlays,
} from "@life-os/google";
import Link from "next/link";
import { Suspense } from "react";
import {
  disconnectGoogle,
  importCalendarAction,
  importTasksAction,
  refreshOverlaysAction,
  saveOverlayAction,
} from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { ProjectSelect } from "@/components/forms";
import { db } from "@/lib/db";
import { button, buttonSecondary, card, cardTitle, input, link, muted, pageTitle } from "@/lib/ui";

type Search = Promise<{ google?: string; preview?: string }>;

async function Notice({ searchParams }: { searchParams: Search }) {
  const { google } = await searchParams;
  const text = {
    connected: "Google is connected.",
    cancelled: "Google sign-in was cancelled.",
    failed: "Google sign-in failed. Check the terminal for details and try again.",
  }[google ?? ""];
  return text ? <p role="status" className="rounded-lg bg-zinc-100 px-3 py-2">{text}</p> : null;
}

async function GoogleCard() {
  const status = await checkConnection(await db());
  return (
    <section className={card}>
      <h2 className={cardTitle}>Google account</h2>
      {status.ok ? (
        <>
          <p>
            Connected as <strong>{status.email}</strong>. I can see <strong>{status.calendars}</strong> calendars and{" "}
            <strong>{status.taskLists}</strong> task lists.
          </p>
          <form action={disconnectGoogle}>
            <button className="text-sm text-zinc-600 underline">Disconnect</button>
          </form>
        </>
      ) : (
        <>
          <p className={muted}>{status.reason}</p>
          <a href="/api/google/connect" className={`${button} w-fit`}>
            Connect Google
          </a>
        </>
      )}
    </section>
  );
}

/** Default project for a Google Tasks list: same name, "My Tasks" → Personal, else a new project. */
function defaultMapping(database: DB, title: string, projects: Project[]): string {
  if (/^my tasks$/i.test(title)) return projects.find((p) => p.kind === "personal")?.id ?? "";
  return findProjectByName(database, title)?.id ?? "new";
}

async function ImportCard({ searchParams }: { searchParams: Search }) {
  const { preview } = await searchParams;
  const database = await db();
  const auth = authorizedClient(database);
  if (!auth) return null;

  if (!preview) {
    return (
      <section className={card}>
        <h2 className={cardTitle}>One-time import from Google</h2>
        <p className={muted}>
          Copies your primary Google Calendar and your Google Tasks into Life OS. After that, Life OS owns them: nothing is
          written back to Google. Running it again only adds what&apos;s new.
        </p>
        <Link href="/connections?preview=1" className={`${button} w-fit`}>
          Check what will be imported
        </Link>
      </section>
    );
  }

  const projects = listProjects(database);
  const { from, to } = calendarImportWindow();
  let events: Awaited<ReturnType<typeof fetchEvents>>;
  let lists: Awaited<ReturnType<typeof fetchTaskLists>>;
  try {
    const primary = (await listCalendars(auth)).find((c) => c.primary);
    [events, lists] = await Promise.all([
      primary ? fetchEvents(auth, primary.id, from, to) : Promise.resolve([]),
      fetchTaskLists(auth),
    ]);
  } catch (err) {
    return <Failed what="what there is to import" err={err} />;
  }
  const calPreview = importEvents(database, events, { dryRun: true });
  const taskPreview = importTasks(database, lists, { dryRun: true, projectFor: {}, includeDone: true });

  return (
    <>
      <section className={card}>
        <h2 className={cardTitle}>Import Google Calendar</h2>
        <p>
          Your primary calendar has <strong>{calPreview.found}</strong> events between {shortDay(from)} {from.slice(0, 4)} and{" "}
          {shortDay(to)} {to.slice(0, 4)}. <strong>{calPreview.added}</strong> are new,{" "}
          {calPreview.alreadyImported} were imported before.
        </p>
        <p className={muted}>
          Imported events go to the Personal project; you can move them later. After the import, new invites to your Gmail
          still show up, read-only, as the &ldquo;New invites&rdquo; calendar.
        </p>
        <ActionForm action={importCalendarAction}>
          <button className={`${button} w-fit`} disabled={calPreview.added === 0}>
            Import {calPreview.added} events
          </button>
        </ActionForm>
      </section>

      <section className={card}>
        <h2 className={cardTitle}>Import Google Tasks</h2>
        <p className={muted}>
          {lists.length} lists, {taskPreview.found} tasks ({taskPreview.alreadyImported} imported before). Choose a project
          for each list.
        </p>
        <ActionForm action={importTasksAction} className="flex flex-col gap-3">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-left">
              <thead className="text-xs text-zinc-600 uppercase">
                <tr>
                  <th className="py-2 font-semibold">Google list</th>
                  <th className="py-2 font-semibold">Open</th>
                  <th className="py-2 font-semibold">Done</th>
                  <th className="py-2 font-semibold">Goes to project</th>
                </tr>
              </thead>
              <tbody>
                {lists.map((l) => {
                  const open = l.tasks.filter((t) => t.status === "todo").length;
                  return (
                    <tr key={l.id} className="border-t border-zinc-100">
                      <td className="py-2 pr-3 font-medium">{l.title}</td>
                      <td className="py-2 pr-3 tabular-nums">{open}</td>
                      <td className="py-2 pr-3 tabular-nums">{l.tasks.length - open}</td>
                      <td className="py-2">
                        <select name={`map:${l.id}`} aria-label={`Project for ${l.title}`} defaultValue={defaultMapping(database, l.title, projects)} className={input}>
                          <option value="new">New project “{l.title}”</option>
                          <option value="">No project</option>
                          {projects.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name}
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <label className="flex min-h-11 items-center gap-2">
            <input type="checkbox" name="includeDone" className="size-5 accent-indigo-600" />
            Also import completed tasks (as done)
          </label>
          <button className={`${button} w-fit`}>Import tasks</button>
        </ActionForm>
      </section>
    </>
  );
}

function guessInstitution(name: string): "RUG" | "TUD" | "other" {
  if (/tu ?delft|\btud\b|delft/i.test(name)) return "TUD";
  if (/\brug\b|groningen/i.test(name)) return "RUG";
  return "other";
}

async function CalendarsCard() {
  const database = await db();
  const auth = authorizedClient(database);
  if (!auth) return null;
  let calendars: Awaited<ReturnType<typeof listCalendars>>;
  try {
    calendars = await listCalendars(auth);
  } catch (err) {
    return <Failed what="your calendars" err={err} />;
  }
  const overlays = new Map(listOverlays(database).map((o) => [o.googleCalendarId, o]));
  const projects = listProjects(database, { includeInactive: true });

  return (
    <section id="calendars" className={card}>
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 className={cardTitle}>Read-only calendars</h2>
        <ActionForm action={refreshOverlaysAction} className="flex flex-wrap items-center gap-2">
          <button className={buttonSecondary}>Refresh now</button>
        </ActionForm>
      </div>
      <p className={muted}>
        Tick the calendars to show in your week, like your course timetables. They are never edited and refresh every 6
        hours while the app runs. Link each one to its course project to give it that colour.
      </p>
      <ul className="flex flex-col">
        {calendars.map((c) => {
          const o = overlays.get(c.id);
          return (
            <li key={c.id} className="border-t border-zinc-100 py-3">
              <ActionForm action={saveOverlayAction} className="flex flex-wrap items-center gap-2">
                <input type="hidden" name="googleCalendarId" value={c.id} />
                <input type="hidden" name="colour" value={c.colour ?? ""} />
                <label className="flex min-h-11 flex-[1_1_240px] items-center gap-2.5">
                  <input type="checkbox" name="show" defaultChecked={Boolean(o)} className="size-5 accent-indigo-600" />
                  <span aria-hidden="true" className="size-3 shrink-0 rounded-[3px]" style={{ background: c.colour ?? "#a1a1aa" }} />
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{c.summary}</span>
                    <span className="block text-xs text-zinc-600">
                      {c.primary ? "Your main calendar: shows new invites only" : "Google calendar"}
                      {o?.lastSyncedAt && ` · updated ${shortDay(dayOf(o.lastSyncedAt))} ${timeOf(o.lastSyncedAt)}`}
                    </span>
                  </span>
                </label>
                <input
                  name="label"
                  aria-label={`Name in Life OS for ${c.summary}`}
                  defaultValue={o?.label ?? (c.primary ? "New invites" : c.summary)}
                  className={`${input} flex-[1_1_180px]`}
                />
                <select
                  name="institution"
                  aria-label={`University for ${c.summary}`}
                  defaultValue={o?.institution ?? guessInstitution(c.summary)}
                  className={`${input} flex-[0_1_130px]`}
                >
                  <option value="TUD">TU Delft</option>
                  <option value="RUG">RUG</option>
                  <option value="other">Other</option>
                </select>
                <div className="flex-[0_1_200px]">
                  <ProjectSelect projects={projects} defaultValue={o?.projectId} label={`Project for ${c.summary}`} />
                </div>
                <button className={buttonSecondary}>Save</button>
              </ActionForm>
            </li>
          );
        })}
      </ul>
      <Link href="/week" className={link}>See them in your week</Link>
    </section>
  );
}

function Failed({ what, err }: { what: string; err: unknown }) {
  const reason = err instanceof Error ? err.message : String(err);
  return (
    <p role="alert" className={`${card} text-red-700`}>
      Couldn&apos;t load {what} from Google: {reason}
      {/invalid_grant/i.test(reason) ? " Click Connect Google again." : " Try reloading the page."}
    </p>
  );
}

export default function ConnectionsPage({ searchParams }: { searchParams: Search }) {
  return (
    <div className="flex max-w-[1100px] flex-col gap-5">
      <header className="flex flex-col gap-1">
        <h1 className={pageTitle}>Connections</h1>
        <p className={muted}>Your Google account, the one-time import and your read-only calendars.</p>
      </header>
      <Suspense>
        <Notice searchParams={searchParams} />
      </Suspense>
      <Suspense fallback={<section className={card}>Checking Google…</section>}>
        <GoogleCard />
      </Suspense>
      <Suspense fallback={<section className={card}>Asking Google what there is to import… (this can take a few seconds)</section>}>
        <ImportCard searchParams={searchParams} />
      </Suspense>
      <Suspense fallback={<section className={card}>Loading your calendars…</section>}>
        <CalendarsCard />
      </Suspense>
    </div>
  );
}
