// Shared Tailwind class names, so every screen looks the same.

export const card = "flex flex-col gap-3 rounded-2xl border border-zinc-200 bg-white p-5";
export const cardTitle = "font-heading text-[17px] font-semibold";
export const pageTitle = "font-heading text-[32px] font-semibold leading-tight";
export const muted = "text-zinc-600";
export const small = "text-xs text-zinc-600";

export const button =
  "inline-flex min-h-11 items-center justify-center rounded-[10px] bg-indigo-600 px-4 font-semibold text-white hover:bg-indigo-700 disabled:opacity-60";
export const buttonSecondary =
  "inline-flex min-h-11 items-center justify-center rounded-[10px] border border-zinc-300 bg-white px-4 font-medium hover:bg-zinc-50";
export const buttonDanger =
  "inline-flex min-h-11 items-center justify-center rounded-[10px] border border-red-300 bg-white px-4 font-medium text-red-700 hover:bg-red-50";
export const input =
  "min-h-11 w-full rounded-[10px] border border-zinc-300 bg-white px-3.5 text-[15px] focus:border-indigo-500 focus:outline-2 focus:outline-indigo-200";
export const label = "flex flex-col gap-1.5 text-sm font-medium text-zinc-700";
export const link = "text-sm text-indigo-700 hover:text-indigo-900";

/** Light tint of a project colour, for backgrounds (hex + alpha). */
export function tint(hex: string): string {
  return `${hex}1a`;
}
