// Copies the Google OAuth Client ID and secret from the JSON file that
// Google Cloud lets you download ("Download JSON") into the root .env.
// The secret is never printed.
//
// Usage: pnpm google:setup            (uses the newest client_secret_*.json in Downloads)
//        pnpm google:setup <file.json>
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";

const root = path.join(import.meta.dirname, "..");
const envFile = path.join(root, ".env");
const expectedRedirect = "http://localhost:3000/api/google/callback";

function newestDownload() {
  const dir = path.join(homedir(), "Downloads");
  if (!existsSync(dir)) return null;
  const files = readdirSync(dir)
    .filter((f) => /^client_secret_.*\.json$/i.test(f))
    .map((f) => path.join(dir, f))
    .sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs);
  return files[0] ?? null;
}

function fail(message) {
  console.error(`\n${message}\n`);
  process.exit(1);
}

const file = process.argv[2] ?? newestDownload();
if (!file || !existsSync(file)) {
  fail('No client_secret_*.json found in Downloads. In Google Cloud, open the client and click "Download JSON".');
}
if (!existsSync(envFile)) fail("No .env file in the project folder. Copy .env.example to .env first.");

const json = JSON.parse(readFileSync(file, "utf8"));
const client = json.web ?? json.installed;
if (!client?.client_id || !client?.client_secret) fail(`${file} does not look like a Google OAuth client file.`);
if (!json.web) fail('This client is not a "Web application". Create a Web application client (see README step 4.6).');

const redirects = client.redirect_uris ?? [];
if (!redirects.includes(expectedRedirect)) {
  console.warn(`\nWarning: the client's redirect URIs do not include ${expectedRedirect}.`);
  console.warn("Google will refuse the sign-in until you add it (README step 4.6).");
}

let env = readFileSync(envFile, "utf8").replace(/^﻿/, "");
for (const [key, value] of [
  ["GOOGLE_CLIENT_ID", client.client_id],
  ["GOOGLE_CLIENT_SECRET", client.client_secret],
]) {
  const line = new RegExp(`^${key}=.*$`, "m");
  env = line.test(env) ? env.replace(line, `${key}=${value}`) : `${env.trimEnd()}\n${key}=${value}\n`;
}
writeFileSync(envFile, env, "utf8");

console.log(`\nSaved to .env from ${path.basename(file)}:`);
console.log(`  GOOGLE_CLIENT_ID=${client.client_id}`);
console.log("  GOOGLE_CLIENT_SECRET=(saved, not shown)");
console.log("\nRestart the app (Ctrl+C, then pnpm dev) so it picks up the new values.");
console.log(`You can delete ${file} now; .env has everything.\n`);
