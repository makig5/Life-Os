import type { Project } from "@life-os/db";
import Link from "next/link";
import type { FormState } from "@/app/actions";
import { button, input, label, link } from "@/lib/ui";
import { ActionForm } from "./action-form";
import { ProjectSelect } from "./forms";

export type EventDefaults = {
  title?: string;
  day: string;
  allDay?: boolean;
  startTime?: string;
  endTime?: string;
  location?: string | null;
  projectId?: string | null;
  notes?: string | null;
};

export function EventForm({
  action,
  projects,
  defaults,
  extra,
}: {
  action: (state: FormState, form: FormData) => Promise<FormState>;
  projects: Project[];
  defaults: EventDefaults;
  extra?: React.ReactNode;
}) {
  return (
    <ActionForm action={action} className="flex flex-col gap-4 rounded-2xl border border-zinc-200 bg-white p-5">
      <label className={label}>
        What
        <input name="title" required defaultValue={defaults.title} className={input} />
      </label>
      <div className="grid gap-4 sm:grid-cols-3">
        <label className={label}>
          Date
          <input type="date" name="day" required defaultValue={defaults.day} className={input} />
        </label>
        <label className={label}>
          Start
          <input type="time" name="startTime" defaultValue={defaults.startTime ?? "09:00"} className={input} />
        </label>
        <label className={label}>
          End
          <input type="time" name="endTime" defaultValue={defaults.endTime ?? "10:00"} className={input} />
        </label>
      </div>
      <label className="flex min-h-11 items-center gap-2 text-sm font-medium text-zinc-700">
        <input type="checkbox" name="allDay" defaultChecked={defaults.allDay} className="size-5 accent-indigo-600" />
        All day (times are ignored)
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={label}>
          Project
          <ProjectSelect projects={projects} defaultValue={defaults.projectId} />
        </label>
        <label className={label}>
          Where
          <input name="location" defaultValue={defaults.location ?? ""} className={input} />
        </label>
      </div>
      <label className={label}>
        Notes
        <textarea name="notes" rows={4} defaultValue={defaults.notes ?? ""} className={`${input} py-2.5`} />
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <button className={button}>Save</button>
        <Link href={`/week?start=${defaults.day}`} className={link}>Cancel</Link>
        <span className="flex-1" />
        {extra}
      </div>
    </ActionForm>
  );
}
