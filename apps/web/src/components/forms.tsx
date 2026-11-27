import type { Project } from "@life-os/db";
import { createTaskAction } from "@/app/actions";
import { button, input } from "@/lib/ui";
import { ActionForm } from "./action-form";

export function ProjectSelect({
  projects,
  name = "projectId",
  defaultValue,
  allowNone = true,
  label = "Project",
}: {
  projects: Project[];
  name?: string;
  defaultValue?: string | null;
  allowNone?: boolean;
  label?: string;
}) {
  return (
    <select name={name} aria-label={label} defaultValue={defaultValue ?? ""} className={input}>
      {allowNone && <option value="">No project</option>}
      {projects.map((p) => (
        <option key={p.id} value={p.id}>
          {p.name}
        </option>
      ))}
    </select>
  );
}

/** Quick "add a task" row. */
export function AddTaskForm({
  projects,
  projectId,
  scheduledFor,
  placeholder = "Add a task",
}: {
  projects: Project[];
  projectId?: string;
  scheduledFor?: string;
  placeholder?: string;
}) {
  return (
    <ActionForm action={createTaskAction} resetOnSuccess className="flex flex-wrap gap-2">
      <input name="title" required aria-label="New task" placeholder={placeholder} className={`${input} flex-[1_1_260px]`} />
      {projectId ? (
        <input type="hidden" name="projectId" value={projectId} />
      ) : (
        <div className="flex-[0_1_200px]">
          <ProjectSelect projects={projects} />
        </div>
      )}
      {scheduledFor ? (
        <input type="hidden" name="scheduledFor" value={scheduledFor} />
      ) : (
        <label className="flex-[0_1_170px]">
          <span className="sr-only">Due date</span>
          <input type="date" name="dueOn" aria-label="Due date" className={input} />
        </label>
      )}
      <button className={button}>Add</button>
    </ActionForm>
  );
}
