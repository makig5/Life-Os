import { addDays, countTasks, getProject, getSchedule, itemsOnDay, listTasks, shortDay, today } from "@life-os/core";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { deleteProjectAction, updateProjectAction } from "@/app/actions";
import { AddTaskForm } from "@/components/forms";
import { ScheduleBlock, TaskRow, timeLabel } from "@/components/items";
import { ProjectForm } from "@/components/project-form";
import { ConfirmButton } from "@/components/toggles";
import { db } from "@/lib/db";
import { buttonDanger, card, cardTitle, muted, pageTitle } from "@/lib/ui";

async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const database = await db();
  const project = getProject(database, id);
  if (!project) notFound();
  const day = today();
  const tasks = listTasks(database, "open", { projectId: id, day });
  const counts = countTasks(database, { projectId: id, day });
  const until = addDays(day, 14);
  const schedule = getSchedule(database, day, until).filter((i) => i.projectId === id);
  const days = Array.from({ length: 14 }, (_, i) => addDays(day, i)).filter((d) => itemsOnDay(schedule, d).length > 0);

  return (
    <>
      <header className="flex flex-col gap-1">
        <p className="flex items-center gap-2 text-zinc-600">
          <span aria-hidden="true" className="size-3 rounded-full" style={{ background: project.colour }} />
          {project.kind === "study" ? "Study" : project.kind === "personal" ? "Personal life" : "Project"}
          {project.status !== "active" && ` · ${project.status}`}
        </p>
        <h1 className={pageTitle}>{project.name}</h1>
        {project.description && <p className={muted}>{project.description}</p>}
      </header>

      <div className="grid items-start gap-5 [grid-template-columns:repeat(auto-fit,minmax(min(100%,380px),1fr))]">
        <section className={card}>
          <div className="flex items-baseline justify-between">
            <h2 className={cardTitle}>Tasks</h2>
            <span className="text-[13px] text-zinc-600">
              {counts.open} open · {counts.done} done
            </span>
          </div>
          <AddTaskForm projects={[]} projectId={project.id} placeholder={`Add a task to ${project.name}`} />
          <div>
            {tasks.length === 0 && <p className={`${muted} py-2`}>No open tasks.</p>}
            {tasks.map((t) => (
              <TaskRow key={t.id} task={t} project={project} day={day} showProject={false} />
            ))}
          </div>
        </section>

        <section className={card}>
          <h2 className={cardTitle}>Next two weeks</h2>
          {days.length === 0 && <p className={muted}>Nothing on the calendar for this project.</p>}
          {days.map((d) => (
            <div key={d} className="flex flex-col gap-2">
              <h3 className="text-xs font-semibold text-zinc-600 uppercase">{d === day ? "Today" : shortDay(d)}</h3>
              {itemsOnDay(schedule, d).map((item) => (
                <div key={`${item.kind}-${item.id}`} className="flex gap-3">
                  <span className="w-[88px] shrink-0 pt-2 text-zinc-600 tabular-nums">{timeLabel(item)}</span>
                  <div className="min-w-0 flex-1">
                    <ScheduleBlock item={item} />
                  </div>
                </div>
              ))}
            </div>
          ))}
        </section>
      </div>

      <details className={card}>
        <summary className={`${cardTitle} cursor-pointer`}>Edit project</summary>
        <ProjectForm
          action={updateProjectAction.bind(null, project.id)}
          project={project}
          defaultColour={project.colour}
          submitLabel="Save"
          extra={
            project.kind !== "personal" && (
              <ConfirmButton
                action={deleteProjectAction.bind(null, project.id)}
                question={`Delete the project “${project.name}”? Its tasks and events are kept, without a project.`}
                className={buttonDanger}
              >
                Delete project
              </ConfirmButton>
            )
          }
        />
      </details>
    </>
  );
}

export default function Page({ params }: PageProps<"/projects/[id]">) {
  return (
    <Suspense fallback={<p className={muted}>Loading project…</p>}>
      <ProjectPage params={params} />
    </Suspense>
  );
}
