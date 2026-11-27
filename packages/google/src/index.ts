import { googleAccount, type DB } from "@life-os/db";
export * from "./calendar-import";
export * from "./tasks-import";
export * from "./timetables";
import { eq } from "drizzle-orm";
import { google } from "googleapis";

/** Everything the app asks Google for. See CLAUDE.md section 3. */
export const GOOGLE_SCOPES = [
  "openid",
  "email",
  "profile",
  "https://www.googleapis.com/auth/calendar.readonly",
  "https://www.googleapis.com/auth/tasks.readonly",
  "https://www.googleapis.com/auth/drive.readonly",
  "https://www.googleapis.com/auth/drive.file",
];

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing ${name} in .env (see README, step "Google sign-in").`);
  return value;
}

export function redirectUri(): string {
  return `${process.env.APP_URL ?? "http://localhost:3000"}/api/google/callback`;
}

export function newOAuthClient() {
  return new google.auth.OAuth2(requireEnv("GOOGLE_CLIENT_ID"), requireEnv("GOOGLE_CLIENT_SECRET"), redirectUri());
}

/** URL of Google's consent screen. `state` protects against forged callbacks. */
export function authUrl(state: string): string {
  return newOAuthClient().generateAuthUrl({
    access_type: "offline",
    prompt: "consent", // always return a refresh token
    scope: GOOGLE_SCOPES,
    state,
    include_granted_scopes: true,
  });
}

/** Swaps the one-time code from Google for tokens and stores the account. */
export async function handleCallback(db: DB, code: string): Promise<{ email: string }> {
  const client = newOAuthClient();
  const { tokens } = await client.getToken(code);
  client.setCredentials(tokens);
  const { data: me } = await google.oauth2({ version: "v2", auth: client }).userinfo.get();
  if (!me.email) throw new Error("Google did not return an email address.");

  const existing = db.select().from(googleAccount).where(eq(googleAccount.email, me.email)).get();
  const values = {
    email: me.email,
    name: me.name ?? null,
    scopes: tokens.scope ?? GOOGLE_SCOPES.join(" "),
    accessToken: tokens.access_token ?? null,
    // Google only sends a refresh token sometimes; keep the old one if missing.
    refreshToken: tokens.refresh_token ?? existing?.refreshToken ?? null,
    expiryDate: tokens.expiry_date ?? null,
  };
  if (existing) db.update(googleAccount).set(values).where(eq(googleAccount.id, existing.id)).run();
  else db.insert(googleAccount).values(values).run();
  return { email: me.email };
}

export function getConnectedAccount(db: DB) {
  return db.select().from(googleAccount).get() ?? null;
}

/** An API client for the connected account. Saves refreshed tokens automatically. */
export function authorizedClient(db: DB) {
  const account = getConnectedAccount(db);
  if (!account?.refreshToken) return null;
  const client = newOAuthClient();
  client.setCredentials({
    access_token: account.accessToken ?? undefined,
    refresh_token: account.refreshToken,
    expiry_date: account.expiryDate ?? undefined,
  });
  client.on("tokens", (t) => {
    db.update(googleAccount)
      .set({
        accessToken: t.access_token ?? account.accessToken,
        refreshToken: t.refresh_token ?? account.refreshToken,
        expiryDate: t.expiry_date ?? account.expiryDate,
      })
      .where(eq(googleAccount.id, account.id))
      .run();
  });
  return client;
}

export function disconnect(db: DB): void {
  db.delete(googleAccount).run();
}

export type ConnectionCheck =
  | { ok: true; email: string; calendars: number; taskLists: number }
  | { ok: false; reason: string };

/** Read-only check that the connection works: counts calendars and task lists. */
export async function checkConnection(db: DB): Promise<ConnectionCheck> {
  const account = getConnectedAccount(db);
  const auth = authorizedClient(db);
  if (!account || !auth) return { ok: false, reason: "Not connected yet." };
  try {
    const [cals, lists] = await Promise.all([
      google.calendar({ version: "v3", auth }).calendarList.list({ maxResults: 250 }),
      google.tasks({ version: "v1", auth }).tasklists.list({ maxResults: 100 }),
    ]);
    return {
      ok: true,
      email: account.email,
      calendars: cals.data.items?.length ?? 0,
      taskLists: lists.data.items?.length ?? 0,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    if (/invalid_grant/i.test(message)) {
      return { ok: false, reason: "Google sign-in expired. Please connect again." };
    }
    return { ok: false, reason: message };
  }
}
