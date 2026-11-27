// Runs once when the server starts: updates the database, then keeps the
// read-only calendars fresh. (Moves to the gateway process in Phase 2.)
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { getDb, migrateAndSeed } = await import("@life-os/db");
  const { authorizedClient, refreshOverlays } = await import("@life-os/google");
  const db = getDb();
  migrateAndSeed(db);

  const globalForTimer = globalThis as unknown as { __lifeOsRefresh?: NodeJS.Timeout };
  if (globalForTimer.__lifeOsRefresh) return; // already running (dev hot reload)

  const refresh = async () => {
    const auth = authorizedClient(db);
    if (!auth) return;
    try {
      // Only calendars not refreshed in the last 6 hours, so a restart catches up without extra calls.
      const { refreshed, failed } = await refreshOverlays(db, auth, { onlyStale: true });
      if (refreshed || failed.length) {
        console.log(`Read-only calendars: refreshed ${refreshed}${failed.length ? `, failed ${failed.map((f) => f.label).join(", ")}` : ""}.`);
      }
    } catch (err) {
      console.error("Calendar refresh failed:", err);
    }
  };
  setTimeout(refresh, 10_000);
  globalForTimer.__lifeOsRefresh = setInterval(refresh, 15 * 60 * 1000);
}
