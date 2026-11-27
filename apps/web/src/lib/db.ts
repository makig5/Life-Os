import { getDb } from "@life-os/db";
import { connection } from "next/server";

/** The database, read at request time (never baked into a prerendered page). */
export async function db() {
  await connection();
  return getDb();
}
