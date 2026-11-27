import { dayOf, getEvent, listProjects, timeOf } from "@life-os/core";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { deleteEventAction, updateEventAction } from "@/app/actions";
import { EventForm } from "@/components/event-form";
import { ConfirmButton } from "@/components/toggles";
import { db } from "@/lib/db";
import { buttonDanger, muted, pageTitle } from "@/lib/ui";

async function EditEvent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const database = await db();
  const event = getEvent(database, id);
  if (!event) notFound();
  const day = event.allDay ? event.start : dayOf(event.start);
  const imported = event.source === "import:google-calendar";

  return (
    <>
      {imported && (
        <p className="rounded-xl bg-blue-50 px-4 py-3 text-[13px] text-blue-950">
          Imported from Google Calendar. Changes here stay in Life OS; Google Calendar is not updated.
        </p>
      )}
      <EventForm
        action={updateEventAction.bind(null, event.id)}
        projects={listProjects(database, { includeInactive: true })}
        defaults={{
          title: event.title,
          day,
          allDay: event.allDay,
          startTime: event.allDay ? undefined : timeOf(event.start),
          endTime: event.allDay ? undefined : timeOf(event.end),
          location: event.location,
          projectId: event.projectId,
          notes: event.notes,
        }}
        extra={
          <ConfirmButton
            action={deleteEventAction.bind(null, event.id, day)}
            question={`Delete the event “${event.title}”? This can't be undone.`}
            className={buttonDanger}
          >
            Delete
          </ConfirmButton>
        }
      />
    </>
  );
}

export default function EditEventPage({ params }: PageProps<"/events/[id]">) {
  return (
    <div className="flex max-w-2xl flex-col gap-5">
      <h1 className={pageTitle}>Edit event</h1>
      <Suspense fallback={<p className={muted}>Loading…</p>}>
        <EditEvent params={params} />
      </Suspense>
    </div>
  );
}
