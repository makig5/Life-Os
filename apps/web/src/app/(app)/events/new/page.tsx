import { isDay, listProjects, today } from "@life-os/core";
import { Suspense } from "react";
import { createEventAction } from "@/app/actions";
import { EventForm } from "@/components/event-form";
import { db } from "@/lib/db";
import { muted, pageTitle } from "@/lib/ui";

async function NewEvent({ searchParams }: Pick<PageProps<"/events/new">, "searchParams">) {
  const { day } = await searchParams;
  const projects = listProjects(await db());
  const start = typeof day === "string" && isDay(day) ? day : today();
  return <EventForm action={createEventAction} projects={projects} defaults={{ day: start }} />;
}

export default function NewEventPage({ searchParams }: PageProps<"/events/new">) {
  return (
    <div className="flex max-w-2xl flex-col gap-5">
      <h1 className={pageTitle}>New event</h1>
      <Suspense fallback={<p className={muted}>Loading…</p>}>
        <NewEvent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
