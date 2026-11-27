import { getTask, listProjects } from "@life-os/core";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { deleteTaskAction, updateTaskAction } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { ProjectSelect } from "@/components/forms";
import { ConfirmButton } from "@/components/toggles";
import { db } from "@/lib/db";
import { button, buttonDanger, input, label, link, muted, pageTitle } from "@/lib/ui";

async function EditTask({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const database = await db();
  const task = getTask(database, id);
  if (!task) notFound();
  const projects = listProjects(database, { includeInactive: true });

  return (
    <>
      <h1 className={pageTitle}>Edit task</h1>
      <ActionForm action={updateTaskAction.bind(null, task.id)} className="flex flex-col gap-4 rounded-2xl border border-zinc-200 bg-white p-5">
        <label className={label}>
          What
          <input name="title" required defaultValue={task.title} className={input} />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={label}>
            Project
            <ProjectSelect projects={projects} defaultValue={task.projectId} />
          </label>
          <label className={label}>
            Status
            <select name="status" defaultValue={task.status} className={input}>
              <option value="todo">To do</option>
              <option value="doing">Doing</option>
              <option value="done">Done</option>
              <option value="dropped">Dropped</option>
            </select>
          </label>
          <label className={label}>
            Due date (deadline)
            <input type="date" name="dueOn" defaultValue={task.dueOn ?? ""} className={input} />
          </label>
          <label className={label}>
            Plan for (day to work on it)
            <input type="date" name="scheduledFor" defaultValue={task.scheduledFor ?? ""} className={input} />
          </label>
        </div>
        <label className={label}>
          Notes
          <textarea name="notes" rows={5} defaultValue={task.notes ?? ""} className={`${input} py-2.5`} />
        </label>
        <input type="hidden" name="back" value="/tasks" />
        <div className="flex flex-wrap items-center gap-3">
          <button className={button}>Save</button>
          <Link href="/tasks" className={link}>Cancel</Link>
          <span className="flex-1" />
          <ConfirmButton
            action={deleteTaskAction.bind(null, task.id)}
            question={`Delete the task “${task.title}”? This can't be undone.`}
            className={buttonDanger}
          >
            Delete
          </ConfirmButton>
        </div>
      </ActionForm>
    </>
  );
}

export default function EditTaskPage({ params }: PageProps<"/tasks/[id]">) {
  return (
    <div className="flex max-w-2xl flex-col gap-5">
      <Suspense fallback={<p className={muted}>Loading…</p>}>
        <EditTask params={params} />
      </Suspense>
    </div>
  );
}
