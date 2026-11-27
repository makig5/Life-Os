import { listProjects } from "@life-os/core";
import { Suspense } from "react";
import { Sidebar } from "@/components/sidebar";
import { db } from "@/lib/db";

async function SidebarWithProjects() {
  const projects = listProjects(await db()).map(({ id, name, colour }) => ({ id, name, colour }));
  return <Sidebar projects={projects} />;
}

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-dvh flex-col md:flex-row">
      <Suspense fallback={<div className="min-h-16 border-b border-zinc-200 bg-white md:h-dvh md:w-60 md:border-r md:border-b-0" />}>
        <SidebarWithProjects />
      </Suspense>
      <main className="flex min-w-0 flex-1 flex-col gap-6 px-4 py-6 md:px-6 md:py-8">{children}</main>
    </div>
  );
}
