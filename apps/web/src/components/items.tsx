import { type Day, type ScheduleItem, shortDay, timeOf } from "@life-os/core";
import type { Project, Task } from "@life-os/db";
import Link from "next/link";
import { tint } from "@/lib/ui";
import { LockIcon } from "./icons";
import { DoneCheckbox } from "./toggles";

export function timeLabel(item: ScheduleItem): string {
  return item.allDay ? "All day" : `${timeOf(item.start)}–${timeOf(item.end)}`;
}

/**
 * One calendar item. Own events: solid with a coloured edge, link to edit.
 * Read-only calendars: dashed outline with a lock, never editable.
 */
export function ScheduleBlock({ item, compact }: { item: ScheduleItem; compact?: boolean }) {
  const sub =
    item.kind === "overlay"
      ? [item.calendar, item.location].filter(Boolean).join(" · ")
      : [item.projectName, item.location].filter(Boolean).join(" · ");
  const body = (
    <>
      {compact && <span className="text-[11px] text-zinc-600 tabular-nums">{timeLabel(item)}</span>}
      <span className={`font-semibold ${compact ? "text-[13px] leading-snug" : ""}`}>{item.title}</span>
      {sub && (
        <span className="flex items-center gap-1.5 text-xs text-zinc-600">
          {item.kind === "overlay" && <LockIcon />}
          {item.kind === "overlay" && <span className="sr-only">Read-only:</span>}
          <span className="truncate">{sub}</span>
        </span>
      )}
    </>
  );
  const pad = compact ? "px-2 py-1.5" : "px-3 py-2";

  if (item.kind === "overlay") {
    return (
      <div className={`flex min-w-0 flex-col gap-0.5 rounded-lg border border-dashed bg-white ${pad}`} style={{ borderColor: item.colour }}>
        {body}
      </div>
    );
  }
  return (
    <Link
      href={`/events/${item.id}`}
      className={`flex min-w-0 flex-col gap-0.5 rounded-lg border-l-4 ${pad} hover:brightness-95`}
      style={{ borderColor: item.colour, background: tint(item.colour) }}
    >
      {body}
    </Link>
  );
}

export function ProjectChip({ project }: { project: Pick<Project, "name" | "colour"> | null | undefined }) {
  if (!project) return <span className="rounded-full bg-zinc-100 px-2 py-px text-xs font-medium text-zinc-700">No project</span>;
  return (
    <span className="rounded-full px-2 py-px text-xs font-medium text-zinc-800" style={{ background: tint(project.colour) }}>
      <span aria-hidden="true" className="mr-1 inline-block size-2 rounded-full" style={{ background: project.colour }} />
      {project.name}
    </span>
  );
}

const SOURCE: Record<Task["source"], string> = {
  web: "Dashboard",
  whatsapp: "WhatsApp",
  "import:google-tasks": "Google Tasks",
};

/** "Due Fri 5 Dec", "Overdue since …", "Planned Mon 30 Nov" */
export function dateLabel(t: Task, day: Day): { text: string; urgent: boolean } | null {
  if (t.dueOn) {
    if (t.dueOn < day) return { text: `Overdue · was due ${shortDay(t.dueOn)}`, urgent: true };
    if (t.dueOn === day) return { text: "Due today", urgent: true };
    return { text: `Due ${shortDay(t.dueOn)}`, urgent: false };
  }
  if (t.scheduledFor) {
    if (t.scheduledFor === day) return { text: "Planned for today", urgent: false };
    return { text: `${t.scheduledFor < day ? "Was planned" : "Planned"} ${shortDay(t.scheduledFor)}`, urgent: false };
  }
  return null;
}

/** A task with its checkbox, project and date. Click the title to edit. */
export function TaskRow({
  task,
  project,
  day,
  showProject = true,
  showSource = false,
}: {
  task: Task;
  project: Project | null | undefined;
  day: Day;
  showProject?: boolean;
  showSource?: boolean;
}) {
  const done = task.status === "done";
  const date = dateLabel(task, day);
  return (
    <div className="flex min-h-14 items-start gap-3 border-t border-zinc-100 py-2.5 first:border-t-0">
      <DoneCheckbox id={task.id} done={done} label={task.title} />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <Link
          href={`/tasks/${task.id}`}
          className={`font-medium hover:underline ${done ? "text-zinc-500 line-through" : ""}`}
        >
          {task.title}
        </Link>
        <span className="flex flex-wrap items-center gap-2 text-xs text-zinc-600">
          {showProject && <ProjectChip project={project} />}
          {date && <span className={date.urgent && !done ? "font-semibold text-red-700" : ""}>{date.text}</span>}
          {showSource && <span>{SOURCE[task.source]}</span>}
        </span>
      </div>
    </div>
  );
}
