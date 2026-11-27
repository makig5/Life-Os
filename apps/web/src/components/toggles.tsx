"use client";

import { useOptimistic, useTransition } from "react";
import { toggleOverlayAction, toggleTaskAction } from "@/app/actions";

/** Tick a task done or not done. */
export function DoneCheckbox({ id, done, label }: { id: string; done: boolean; label: string }) {
  const [optimistic, setOptimistic] = useOptimistic(done);
  const [, start] = useTransition();
  return (
    <input
      type="checkbox"
      aria-label={`Done: ${label}`}
      checked={optimistic}
      onChange={(e) => {
        const next = e.target.checked;
        start(async () => {
          setOptimistic(next);
          await toggleTaskAction(id, next);
        });
      }}
      className="mt-0.5 size-5 shrink-0 cursor-pointer accent-indigo-600"
    />
  );
}

/** Show or hide one read-only calendar in the week view. */
export function OverlayChip({ id, label, colour, visible }: { id: string; label: string; colour: string; visible: boolean }) {
  const [optimistic, setOptimistic] = useOptimistic(visible);
  const [, start] = useTransition();
  return (
    <label className="flex min-h-10 cursor-pointer items-center gap-2 rounded-full border border-zinc-300 bg-white px-3 text-[13px]">
      <input
        type="checkbox"
        checked={optimistic}
        onChange={(e) => {
          const next = e.target.checked;
          start(async () => {
            setOptimistic(next);
            await toggleOverlayAction(id, next);
          });
        }}
        className="size-4 accent-indigo-600"
      />
      <span aria-hidden="true" className="size-2.5 rounded-[3px] border-[1.5px] border-dashed" style={{ borderColor: colour }} />
      {label}
    </label>
  );
}

/** A button that asks "are you sure?" before running a destructive action. */
export function ConfirmButton({
  action,
  question,
  children,
  className,
}: {
  action: () => Promise<void>;
  question: string;
  children: React.ReactNode;
  className?: string;
}) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      className={className}
      onClick={() => {
        if (window.confirm(question)) start(() => action());
      }}
    >
      {children}
    </button>
  );
}
