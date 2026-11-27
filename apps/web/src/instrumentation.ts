// Runs once when the server starts: makes sure the database is up to date.
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { getDb, migrateAndSeed } = await import("@life-os/db");
    migrateAndSeed(getDb());
  }
}
