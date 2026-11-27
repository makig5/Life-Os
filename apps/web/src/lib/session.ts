// Single-password login. The cookie holds an HMAC, so it can't be forged
// without knowing APP_PASSWORD. Uses Web Crypto so it also works in proxy.ts.

export const SESSION_COOKIE = "lifeos_session";
export const SESSION_MAX_AGE = 60 * 60 * 24 * 30; // 30 days

async function hmac(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(message));
  return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, "0")).join("");
}

function password(): string {
  const pw = process.env.APP_PASSWORD;
  if (!pw) throw new Error("Set APP_PASSWORD in the .env file (see README).");
  return pw;
}

/** Token format: "<expiresAtMs>.<hmac>". */
export async function createSessionToken(now = Date.now()): Promise<string> {
  const expires = now + SESSION_MAX_AGE * 1000;
  return `${expires}.${await hmac(password(), `session:${expires}`)}`;
}

export async function verifySessionToken(token: string | undefined, now = Date.now()): Promise<boolean> {
  if (!token) return false;
  const [expires, sig] = token.split(".");
  if (!expires || !sig || Number(expires) < now) return false;
  const expected = await hmac(password(), `session:${expires}`);
  return timingSafeEqual(sig, expected);
}

export function checkPassword(attempt: string): boolean {
  return timingSafeEqual(attempt, password());
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export function secureCookies(): boolean {
  return (process.env.APP_URL ?? "").startsWith("https://");
}
