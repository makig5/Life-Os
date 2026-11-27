"use server";

import { getDb } from "@life-os/db";
import { disconnect } from "@life-os/google";
import { revalidatePath } from "next/cache";

export async function disconnectGoogle(): Promise<void> {
  disconnect(getDb());
  revalidatePath("/");
}
