import { project } from "@life-os/db";
import { checkConnection } from "@life-os/google";
import { Suspense } from "react";
import { db } from "@/lib/db";
import { disconnectGoogle } from "./actions";
import { logout } from "./login/actions";

const card = "rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900";
const button =
  "inline-block rounded-lg bg-zinc-900 px-3 py-2 text-sm font-medium text-white dark:bg-white dark:text-zinc-900";

async function GoogleCard() {
  const status = await checkConnection(await db());
  return (
    <section className={card}>
      <h2 className="mb-2 font-semibold">Google account</h2>
      {status.ok ? (
        <>
          <p className="text-sm">
            Connected as <strong>{status.email}</strong>. I can see <strong>{status.calendars}</strong> calendars
            and <strong>{status.taskLists}</strong> task lists.
          </p>
          <form action={disconnectGoogle} className="mt-3">
            <button className="text-sm text-zinc-500 underline">Disconnect</button>
          </form>
        </>
      ) : (
        <>
          <p className="mb-3 text-sm text-zinc-600 dark:text-zinc-400">{status.reason}</p>
          <a href="/api/google/connect" className={button}>
            Connect Google
          </a>
        </>
      )}
    </section>
  );
}

async function Projects() {
  const rows = (await db()).select().from(project).all();
  return (
    <section className={card}>
      <h2 className="mb-2 font-semibold">Projects</h2>
      <ul className="flex flex-col gap-1">
        {rows.map((p) => (
          <li key={p.id} className="flex items-center gap-2 text-sm">
            <span className="size-3 rounded-full" style={{ background: p.colour }} />
            {p.name}
          </li>
        ))}
      </ul>
    </section>
  );
}

async function Notice({ searchParams }: { searchParams: Promise<{ google?: string }> }) {
  const { google } = await searchParams;
  const text = {
    connected: "Google is connected.",
    cancelled: "Google sign-in was cancelled.",
    failed: "Google sign-in failed. Check the terminal for details and try again.",
  }[google ?? ""];
  return text ? <p className="rounded-lg bg-zinc-100 px-3 py-2 text-sm dark:bg-zinc-800">{text}</p> : null;
}

export default function Home({ searchParams }: { searchParams: Promise<{ google?: string }> }) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-4 px-4 py-8">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Life OS</h1>
        <form action={logout}>
          <button className="text-sm text-zinc-500 underline">Log out</button>
        </form>
      </header>
      <Suspense>
        <Notice searchParams={searchParams} />
      </Suspense>
      <Suspense fallback={<section className={card}>Checking Google…</section>}>
        <GoogleCard />
      </Suspense>
      <Suspense fallback={<section className={card}>Loading projects…</section>}>
        <Projects />
      </Suspense>
    </main>
  );
}
