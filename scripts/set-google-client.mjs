// Copies the Google OAuth Client ID and secret from the JSON file that
// Google Cloud lets you download ("Download JSON") into the root .env.
// The secret is never printed.
//
// Usage: pnpm google:setup            (uses the newest client_secret_*.json in Downloads)
//        pnpm google:setup <file.json>
//        pnpm google:setup --paste    (type/paste the ID and secret; the secret is hidden)
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";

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

async function fromPaste() {
  console.log("\nPaste each value and press Enter. The secret stays hidden while you paste.\n");
  let muted = false;
  // While muted, echo nothing: the secret never appears on screen.
  const output = new Writable({
    write(chunk, _enc, done) {
      if (!muted) process.stdout.write(chunk);
      done();
    },
  });
  const rl = createInterface({ input: process.stdin, output, terminal: Boolean(process.stdin.isTTY) });
  // Read lines through the iterator so none are lost if they arrive early.
  const lines = rl[Symbol.asyncIterator]();
  const nextLine = async () => ((await lines.next()).value ?? "").replace(/^﻿/, "").trim();
  process.stdout.write("Client ID: ");
  const client_id = await nextLine();
  process.stdout.write("Client secret (hidden): ");
  muted = true;
  const client_secret = await nextLine();
  muted = false;
  rl.close();
  process.stdout.write("\n");
  if (!/\.apps\.googleusercontent\.com$/.test(client_id)) fail("That Client ID doesn't look right (it ends in .apps.googleusercontent.com).");
  if (client_secret.length < 10) fail("That client secret looks too short.");
  return { client_id, client_secret, source: "what you pasted" };
}

function fromFile() {
  const file = process.argv[2] ?? newestDownload();
  if (!file || !existsSync(file)) {
    fail('No client_secret_*.json found in Downloads. Download the JSON, or run "pnpm google:setup --paste".');
  }
  const json = JSON.parse(readFileSync(file, "utf8"));
  const client = json.web ?? json.installed;
  if (!client?.client_id || !client?.client_secret) fail(`${file} does not look like a Google OAuth client file.`);
  if (!json.web) fail('This client is not a "Web application". Create a Web application client (see README step 4.6).');
  if (!(client.redirect_uris ?? []).includes(expectedRedirect)) {
    console.warn(`\nWarning: the client's redirect URIs do not include ${expectedRedirect}.`);
    console.warn("Google will refuse the sign-in until you add it (README step 4.6).");
  }
  return { client_id: client.client_id, client_secret: client.client_secret, source: path.basename(file), file };
}

if (!existsSync(envFile)) fail("No .env file in the project folder. Copy .env.example to .env first.");
const client = process.argv[2] === "--paste" ? await fromPaste() : fromFile();

let env = readFileSync(envFile, "utf8").replace(/^﻿/, "");
for (const [key, value] of [
  ["GOOGLE_CLIENT_ID", client.client_id],
  ["GOOGLE_CLIENT_SECRET", client.client_secret],
]) {
  const line = new RegExp(`^${key}=.*$`, "m");
  env = line.test(env) ? env.replace(line, `${key}=${value}`) : `${env.trimEnd()}\n${key}=${value}\n`;
}
writeFileSync(envFile, env, "utf8");

console.log(`\nSaved to .env from ${client.source}:`);
console.log(`  GOOGLE_CLIENT_ID=${client.client_id}`);
console.log("  GOOGLE_CLIENT_SECRET=(saved, not shown)");
console.log("\nRestart the app (Ctrl+C, then pnpm dev) so it picks up the new values.");
if (client.file) console.log(`You can delete ${client.file} now; .env has everything.`);
console.log("");
