"use client";

import { useActionState, useEffect, useRef } from "react";
import type { FormState } from "@/app/actions";

type Props = {
  action: (state: FormState, form: FormData) => Promise<FormState>;
  children: React.ReactNode;
  className?: string;
  /** Clear the fields after a successful submit (for "add" forms). */
  resetOnSuccess?: boolean;
};

/** A form that runs a Server Action and shows its error or success message. */
export function ActionForm({ action, children, className, resetOnSuccess }: Props) {
  const [state, formAction, pending] = useActionState(action, {});
  const ref = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (resetOnSuccess && state.at) ref.current?.reset();
  }, [resetOnSuccess, state.at]);

  return (
    <form ref={ref} action={formAction} className={className} aria-busy={pending}>
      <fieldset disabled={pending} className="contents">
        {children}
      </fieldset>
      {state.error && (
        <p role="alert" className="basis-full text-sm font-medium text-red-700">
          {state.error}
        </p>
      )}
      {state.message && !state.error && (
        <p role="status" className="basis-full text-sm text-emerald-800">
          {state.message}
        </p>
      )}
      {pending && <p className="basis-full text-sm text-zinc-600">Working…</p>}
    </form>
  );
}
