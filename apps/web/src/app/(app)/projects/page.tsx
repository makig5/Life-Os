import { countTasks, listProjects, nextColour } from "@life-os/core";
import Link from "next/link";
import { Suspense } from "react";
import { createProjectAction } from "@/app/actions";
import { ProjectForm } from "@/components/project-form";
import { db } from "@/lib/db";
import { card, cardTitle, muted, pageTitle } from "@/lib/ui";

const KIND = { study: "Study", project: "Project", personal: "Personal life" };
const STATUS = { active: "", paused: " · paused", done: " · done" };

async function Projects() {
  const database = await db();
  const projects = listProjects(database, { includeInactive: true });
  return (
    <>
      <div className="grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(min(100%,260px),1fr))]">
        {projects.map((p) => {
          const counts = countTasks(database, { projectId: p.id });
          return (
            <Link key={p.id} href={`/projects/${p.id}`} className={`${card} hover:border-zinc-300`}>
              <span className="flex items-center gap-2.5">
                <span aria-hidden="true" className="size-3 rounded-full" style={{ background: p.colour }} />
                <span className="font-heading text-lg font-semibold">{p.name}</span>
              </span>
              <span className="text-[13px] text-zinc-600">
                {KIND[p.kind]}
                {STATUS[p.status]} · {counts.open} open · {counts.today} today
              </span>
            </Link>
          );
        })}
      </div>
      <section className={card}>
        <h2 className={cardTitle}>New project</h2>
        <ProjectForm action={createProjectAction} defaultColour={nextColour(database)} submitLabel="Create project" />
      </section>
    </>
  );
}

export default function ProjectsPage() {
  return (
    <div className="flex max-w-[1100px] flex-col gap-5">
      <header className="flex flex-col gap-1">
        <h1 className={pageTitle}>Projects</h1>
        <p className={muted}>Everything belongs to a project. Courses are projects too.</p>
      </header>
      <Suspense fallback={<p className={muted}>Loading projects…</p>}>
        <Projects />
      </Suspense>
    </div>
  );
}
