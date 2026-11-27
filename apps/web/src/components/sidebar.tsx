"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { logout } from "@/app/login/actions";
import { PlugIcon, ProjectsIcon, TasksIcon, TodayIcon, WeekIcon } from "./icons";

const NAV = [
  { href: "/", label: "Today", Icon: TodayIcon },
  { href: "/week", label: "Week", Icon: WeekIcon },
  { href: "/tasks", label: "Tasks", Icon: TasksIcon },
  { href: "/projects", label: "Projects", Icon: ProjectsIcon },
  { href: "/connections", label: "Connections", Icon: PlugIcon },
];

type ProjectLink = { id: string; name: string; colour: string };

function isActive(path: string, href: string) {
  return href === "/" ? path === "/" : path === href || path.startsWith(`${href}/`);
}

export function Sidebar({ projects }: { projects: ProjectLink[] }) {
  const path = usePathname();
  const item = (active: boolean) =>
    `flex min-h-11 items-center gap-2.5 rounded-[10px] px-3 ${
      active ? "bg-indigo-50 font-semibold text-indigo-800" : "font-medium text-zinc-700 hover:bg-zinc-50"
    }`;

  return (
    <nav
      aria-label="Main navigation"
      className="flex flex-col gap-6 border-b border-zinc-200 bg-white px-4 py-4 md:sticky md:top-0 md:h-dvh md:w-60 md:shrink-0 md:overflow-y-auto md:border-r md:border-b-0 md:py-6"
    >
      <div className="flex items-center gap-2.5 px-2">
        <span className="font-heading flex size-7 items-center justify-center rounded-lg bg-indigo-600 font-semibold text-white">
          L
        </span>
        <span className="font-heading text-lg font-semibold">Life OS</span>
      </div>

      <div className="-mx-1 flex gap-0.5 overflow-x-auto px-1 md:flex-col md:overflow-visible">
        {NAV.map(({ href, label, Icon }) => {
          const active = isActive(path, href);
          return (
            <Link key={href} href={href} aria-current={active ? "page" : undefined} className={`${item(active)} shrink-0`}>
              <Icon />
              {label}
            </Link>
          );
        })}
      </div>

      <div className="hidden flex-col gap-0.5 md:flex">
        <span className="px-3 pb-1.5 text-xs font-semibold tracking-wide text-zinc-600 uppercase">Projects</span>
        {projects.map((p) => {
          const href = `/projects/${p.id}`;
          return (
            <Link key={p.id} href={href} aria-current={path === href ? "page" : undefined} className={`${item(path === href)} min-h-10`}>
              <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full" style={{ background: p.colour }} />
              <span className="truncate">{p.name}</span>
            </Link>
          );
        })}
      </div>

      <form action={logout} className="mt-auto hidden px-3 md:block">
        <button className="text-sm text-zinc-600 underline hover:text-zinc-900">Log out</button>
      </form>
    </nav>
  );
}
