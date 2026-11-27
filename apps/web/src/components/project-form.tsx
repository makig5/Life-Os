import { PROJECT_COLOURS } from "@life-os/core";
import type { Project } from "@life-os/db";
import type { FormState } from "@/app/actions";
import { button, input, label } from "@/lib/ui";
import { ActionForm } from "./action-form";

export function ProjectForm({
  action,
  project,
  defaultColour,
  submitLabel,
  extra,
}: {
  action: (state: FormState, form: FormData) => Promise<FormState>;
  project?: Project;
  defaultColour: string;
  submitLabel: string;
  extra?: React.ReactNode;
}) {
  const personal = project?.kind === "personal";
  return (
    <ActionForm action={action} className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <label className={`${label} sm:col-span-1`}>
          Name
          <input name="name" required defaultValue={project?.name} placeholder="e.g. Crowd Computing" className={input} />
        </label>
        <label className={label}>
          Kind
          {personal ? (
            <>
              <input type="hidden" name="kind" value="personal" />
              <input disabled value="Personal life" className={input} />
            </>
          ) : (
            <select name="kind" defaultValue={project?.kind ?? "project"} className={input}>
              <option value="study">Study (a course)</option>
              <option value="project">Project</option>
            </select>
          )}
        </label>
        <label className={label}>
          Status
          <select name="status" defaultValue={project?.status ?? "active"} className={input}>
            <option value="active">Active</option>
            <option value="paused">Paused</option>
            <option value="done">Done</option>
          </select>
        </label>
      </div>
      <fieldset className="flex flex-col gap-1.5">
        <legend className="mb-1.5 text-sm font-medium text-zinc-700">Colour</legend>
        <div className="flex flex-wrap gap-2">
          {PROJECT_COLOURS.map((c) => (
            <label key={c} className="cursor-pointer">
              <input type="radio" name="colour" value={c} defaultChecked={(project?.colour ?? defaultColour) === c} className="peer sr-only" />
              <span
                className="block size-11 rounded-full border-4 border-white ring-2 ring-transparent peer-checked:ring-zinc-900 peer-focus-visible:ring-indigo-400"
                style={{ background: c }}
              />
              <span className="sr-only">{c}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <label className={label}>
        Description
        <textarea name="description" rows={2} defaultValue={project?.description ?? ""} className={`${input} py-2.5`} />
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <button className={button}>{submitLabel}</button>
        <span className="flex-1" />
        {extra}
      </div>
    </ActionForm>
  );
}
