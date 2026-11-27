# CLAUDE.md: Life OS

A personal "life operating system" for one user. It keeps time (calendar), tasks, projects, contacts, lists and documents in one place. The user talks to it in natural language through WhatsApp. It also has a web dashboard that installs on the phone as a PWA.

This file is the brief for every Claude session that works on this project. Read it fully before you change anything. Keep it current: when a decision changes, update this file in the same change.

---

## 1. Who this is for

- **One user**: a student following courses at RUG and TU Delft while running several projects in parallel and managing personal life.
- **The user does little coding.** Claude writes nearly all the code. So:
  - Keep the stack small and boring. Prefer one language (TypeScript) everywhere.
  - Explain each step in plain words. Give the exact commands to run, each in its own code block.
  - Each phase must end in something the user can click or message and see working.
  - Do not add frameworks, services or abstractions "for later".
- **Language:** English only, in the UI and in WhatsApp replies.

### Working rule: Claude does it, the user only does what Claude can't

- **Claude does everything it can itself.** That covers running commands, installing packages, cloning and pulling, creating and editing files, filling in non-secret settings, starting the app, testing it in a browser, committing and pushing. Don't hand the user a command to run when Claude can run it.
- **Ask the user only for what Claude cannot do**, for example:
  - approving access (connecting their computer, GitHub, permission prompts)
  - signing in to their own accounts and clicking consent screens (Google, GitHub)
  - entering secrets (passwords, API keys, OAuth client secrets) when there is no secure way for Claude to set them
  - things on their phone (scanning the WhatsApp QR code, installing the PWA)
  - decisions that are theirs to make
- When something is needed from the user, collect it in **one short numbered list** at the end of the message, with the exact click path or command. Then continue with everything that doesn't depend on it.
- If a step is blocked (no access, a tool refused), say so plainly, do the rest, and list what the user must do to unblock it.

### Where the work happens

- The app runs on the **user's Windows PC**. Node.js and Git are already installed there (confirmed 2026-11-27).
- The project folder on the PC is on the Desktop: `Desktop\Life-Os` (a clone of `makig5/Life-Os`).
- **Preferred:** work directly on the PC, through a Claude Code session running there (Claude desktop app) or a cloud session connected to the PC through Remote Control. Then Claude runs the commands itself.
- **Fallback:** when only a cloud session is available, build and test there, push to GitHub, and the PC gets the changes with `git pull`.

## 2. Product decisions (from the interview, 2026-11-27)

| Topic | Decision |
|---|---|
| Source of truth | **The app's own database.** Google data is imported into it. |
| Google Tasks | **One-time import** of all 11 lists. After the import the app owns tasks, and nothing is written back to Google Tasks. |
| Google Calendar (primary) | **One-time import** of events into the app's database. After that the app owns personal events. (See open question Q1 about invites.) |
| RUG / TU Delft timetables | **Read-only overlay.** About 35 subscribed calendars. They are shown in the week view and can be toggled per course. They are never edited and never copied as editable events. They refresh periodically. |
| Interface | **Web dashboard + installable PWA** (one codebase). No native app. |
| WhatsApp | **Unofficial link to the user's own number** (Baileys, "linked device"). See section 5 for the strict rules. |
| Chat brain | **Natural language through Claude** with tool use. |
| Organisation model | **Projects.** Everything belongs to a project. "Personal life" is a project too. Studies are projects (one per course or one per university; the user picks). |
| Lists | Generic **collections** (e.g. "Venues", "Restaurants", "Ideas", "Books"). Items can have photos, location, links and notes. |
| Documents | **Google Drive.** Search and send over WhatsApp, save WhatsApp files into Drive, answer questions about document contents. |
| Contacts | Built from a **one-time read-only WhatsApp contact scan**, plus **LinkedIn and Instagram data exports**, plus capture by chat (screenshots, contact cards). |
| Proactive messages | **Evening review** (daily) and **weekly review**, both in WhatsApp. The user can reply with new tasks, photos, docs and contact info. |
| Confirmations | Adds happen at once. **Deletes, moves of events, and bulk changes need a "yes" in chat first.** |
| Hosting | **The user's own computer** for now. WhatsApp, reminders and reviews only run while it is on and awake. Design it so the app can move to a small server later with no code changes (config only). |
| First milestone | **Dashboard + calendar** (see section 8). |

## 3. Architecture

```
                 ┌───────────────────────────────────────────┐
 WhatsApp  ◄────►│  wa-gateway (Baileys)                     │
 (self-chat)     │  - only reads/writes the user's self-chat │
                 └──────────────┬────────────────────────────┘
                                │ internal HTTP / function calls
 Browser / PWA ◄─►  web (Next.js)  ◄──►  core (domain logic + Claude agent)
                                │                    │
                                ▼                    ▼
                         SQLite (Drizzle)     Google APIs (Calendar read,
                         + local file store    Drive read/write, OAuth)
                                ▲
                         scheduler (node-cron): timetable refresh,
                         evening/weekly review, reminders
```

### Stack
- **Language:** TypeScript (Node 22 LTS), pnpm workspaces.
- **Web:** Next.js (App Router) + Tailwind + shadcn/ui. PWA through a web manifest + service worker.
- **Database:** SQLite through **Drizzle ORM** (one file, easy backups, runs on a laptop). Keep the queries Postgres-compatible so a later move to Postgres is only a driver change.
- **WhatsApp:** `@whiskeysockets/baileys` (multi-device). Auth state is stored on disk under `data/wa-auth/`.
- **AI:** Anthropic TypeScript SDK (`@anthropic-ai/sdk`) with tool use.
  - Default chat model: `claude-sonnet-5-5`. Cheap extraction/classification: `claude-haiku-5-5`.
  - Keep model IDs in config (`src/config.ts`), not scattered through the code. Check the current model list before changing them.
  - Use prompt caching for the system prompt and tool definitions.
- **Google:** `googleapis` with OAuth 2.0 (desktop/web client) for the user's account. Scopes:
  - `calendar.readonly` (import + timetable overlay)
  - `tasks.readonly` (one-time import)
  - `drive.file` + `drive.readonly` (search/read all files; write only files the app creates or uploads)
- **Scheduler:** `node-cron` in the same long-running process.
- **Validation:** `zod` for every tool input, API body and import row.
- **Tests:** Vitest for core logic. Playwright for a few dashboard smoke tests.

### Repository layout (target)
```
apps/
  web/            Next.js dashboard + API routes + PWA
  gateway/        long-running process: Baileys + scheduler
packages/
  core/           domain model, services, Claude agent + tools
  db/             Drizzle schema, migrations, seed
  google/         OAuth, Calendar/Tasks import, Drive client
  importers/      LinkedIn CSV, Instagram JSON, WhatsApp contact scan
data/             (gitignored) sqlite db, wa-auth, uploads cache, backups
docs/             user guides (e.g. exporting-contacts.md)
```

Run everything with one command: `pnpm dev` (web + gateway).

## 4. Data model (first version)

All tables have `id` (ULID), `created_at` and `updated_at`. Every user-facing item can link to a project.

- **project**: name, kind (`study` | `project` | `personal`), colour, status (`active` | `paused` | `done`), description. Seed it with a "Personal" project.
- **task**: title, notes, project_id, status (`todo` | `doing` | `done` | `dropped`), due_at, scheduled_for (date), priority (1–4), estimate_min, source (`whatsapp` | `web` | `import:google-tasks`), source_ref.
- **event**: title, start, end, all_day, location, project_id, notes, source (`app` | `import:google-calendar`), source_ref.
- **timetable_calendar**: google_calendar_id, label, institution (`RUG` | `TUD` | `other`), visible (bool), project_id, last_synced_at.
- **timetable_event**: a read-only cache of timetable calendars (calendar_id, google_event_id, title, start, end, location). It is replaced on every refresh and never edited by the user.
- **contact**: display_name, phones[], emails[], whatsapp_jid, instagram_handle, linkedin_url, company, role/position, location (city/country), how_we_met, notes (free text), last_contact_at, tags[].
- **contact_source**: contact_id, source (`whatsapp-scan` | `linkedin-export` | `instagram-export` | `chat-capture`), raw_ref. Used for merging and auditing.
- **collection**: name (e.g. "Venues"), icon, project_id (optional), field_schema (JSON: e.g. venues have location, capacity, price, vibe).
- **collection_item**: collection_id, title, fields (JSON), notes, location, url, media[] (attachment ids).
- **attachment**: kind (`image` | `pdf` | `doc` | `audio` | `other`), drive_file_id, drive_url, mime, original_name, caption, extracted_text, linked_type, linked_id.
- **document_index**: drive_file_id, title, folder_path, mime, modified_at, text_chunks (for Q&A), embedding/keyword fields. Index only folders the user allows.
- **message_log**: direction (`in` | `out`), text, attachments, tool_calls (JSON), created_at. It holds the self-chat history only.
- **pending_action**: a proposed destructive action waiting for "yes" (payload, expires_at).

### Contact fields the app must NOT infer
Do **not** infer or store ethnicity, religion, health, sexual orientation, political views or similar special-category data. Do not guess them from names, photos or messages. The free-text `notes` field is the only place for anything personal, and only the user writes in it.

## 5. WhatsApp rules (strict; never break these)

The link uses the user's personal number through an unofficial library. That is against WhatsApp's terms, and the number could be restricted. Keep the footprint minimal:

1. **The assistant lives in the user's self-chat** ("Message yourself", i.e. the chat whose JID is the user's own number). Only messages in that chat are processed.
2. **Never send a message to anyone other than the user's own self-chat.** Enforce this in code: the send function rejects any JID that is not `OWN_JID`. Write a unit test for it.
3. **Never read other chats**, with one exception: the **one-time contact scan** (section 6). It is read-only, runs only when the user starts it by hand (CLI command or dashboard button), and saves only contact fields, never message content.
4. Ignore every incoming message from other chats in the Baileys event handler. Drop them at the first line of the handler; do not log them or store them.
5. No group joins, no status posts, no read receipts, no "typing…" in other chats. Do not mark other chats as read.
6. Rate-limit outgoing messages (e.g. at most 1 message per second, and a daily cap).
7. If the session is logged out, stop and notify through the dashboard. Do not try to re-pair automatically.

## 6. Contacts: how they get in

1. **One-time WhatsApp scan (read-only):** read the address book and chat list Baileys exposes (names, numbers, push names, "about" text where available). Create contacts with source `whatsapp-scan`. Do not keep any message text. Fields like role or location from the "about" text become *suggestions* that the user approves in the dashboard.
2. **LinkedIn export:** import `Connections.csv` (first/last name, URL, email if shared, company, position, connected on).
3. **Instagram export:** import the `followers_and_following` JSON (handles and profile links). Instagram gives handles only, so these become "unmatched handles" that the user can link to contacts.
4. **Capture by chat:** a forwarded contact card, a screenshot of a profile or business card, or a text like "met Sara at the TU Delft career fair, she does UX at Philips" creates or updates a contact.
5. **Merging:** match on phone, email, LinkedIn URL or handle first, then fuzzy name match. Fuzzy matches go to a review queue in the dashboard and are never merged without the user.

The user guide for steps 2 and 3 is in `docs/exporting-contacts.md`.

## 7. The WhatsApp assistant (Claude agent)

- Every self-chat message goes to `core/agent` with: the system prompt, the last ~20 messages from `message_log`, today's date and time zone (Europe/Amsterdam), the list of active projects and collections, and any attachments.
- The agent acts **only through typed tools** (zod-validated). It never writes to the DB directly. First set of tools:
  - `create_task`, `update_task`, `complete_task`, `list_tasks(filter)`
  - `create_event`, `move_event`*, `delete_event`*, `get_schedule(range)` (includes the timetable overlay)
  - `create_project`, `list_projects`
  - `add_collection_item(collection, fields, media)`, `create_collection`, `search_collection`
  - `upsert_contact`, `find_contact`, `log_interaction`
  - `save_attachment_to_drive(attachment, folder?)`, `search_documents(query)`, `send_document(file)`, `ask_documents(question)`
  - `confirm_pending(id)` / `cancel_pending(id)`
  - (* = destructive: creates a `pending_action` and asks "yes?" first, as do bulk changes of more than 3 items)
- Images: Claude reads the image directly (vision). Example: a photo of a venue plus "add to venues" gives a collection item with the photo saved to Drive (`Life OS/Collections/Venues/`), plus name and location if visible.
- Replies are short, plain text, WhatsApp-friendly, and always state what was done ("Added task *Email supervisor* to *Thesis*, due Fri 5 Dec.").
- If a request is ambiguous (which project? which day?), ask one short question instead of guessing.
- Log every tool call in `message_log` so the dashboard can show an audit trail and an undo button for adds.

### Proactive messages
- **Evening review** (default 21:00, configurable): done today, still open, tomorrow's schedule (including classes from the timetables), and one question: "Anything to add for tomorrow?". Replies are processed as normal messages.
- **Weekly review** (default Sunday 19:00): the week per project, overdue items, deadlines in the next 14 days, contacts not followed up.
- When the computer was off at the scheduled time, send the missed review once at the next start-up, only if it is still the same evening/day. Otherwise skip it.

## 8. Build plan (phases)

Each phase ends with a demo the user can try. Do not start the next phase before the user confirms the current one works.

**Phase 0: Skeleton** (done 2026-11-27 on the user's PC: login works, Google connected, sees 35 calendars and 11 task lists. Google Cloud project `life-os-516013`, OAuth app in **Testing** mode with the user as test user, because publishing needs a public home page + privacy policy; so re-connect is needed about every 7 days. The client secret was once pasted in chat: rotate it.)
- pnpm monorepo, Next.js app, Drizzle + SQLite, `pnpm dev`, a `.env.example`, and a README with setup steps for a non-developer.
- Google OAuth sign-in for the user's account (local redirect `http://localhost:3000/api/google/callback`).

**Phase 1: Dashboard + calendar (first milestone)** (in progress 2026-11-27 on branch `phase1-wip`: core, importers, tests (22 pass), all screens and PWA files written; projects Thesis, Thesis prep, Crowd Computing created in the DB. **Open bug:** pages stopped revealing their streamed `<Suspense>` content in the browser (content arrives hidden, `$RC` swap never runs) right after adding the service worker / changing the sidebar fallback; Today worked before that. Check `public/sw.js` first. The import itself has not been run yet.)
- Projects CRUD, with "Personal" seeded.
- One-time import of the primary Google Calendar and all 11 Google Tasks lists. Show a preview (counts per list) and map each Tasks list to a project before importing. The import must be safe to run again (dedupe on `source_ref`).
- Timetable overlay: list all calendars, let the user mark which ones are RUG/TUD timetables and link them to projects, toggle visibility, refresh every 6 hours.
- Views: **Today**, **Week** (events + timetable overlay + scheduled tasks), **Project page** (tasks, events, later docs/contacts), **Task inbox**.
- PWA install on the phone (manifest, icons, offline shell).

**Phase 2: WhatsApp gateway + agent**
- Baileys pairing through a QR code shown in the dashboard, plus the self-chat-only guard and its tests.
- Agent with the task/event/project/schedule tools, and the confirmation flow.
- Evening and weekly reviews.

**Phase 3: Lists and capture**
- Collections and items, photos through WhatsApp, collection views in the dashboard (grid with photos, map if locations exist).

**Phase 4: Documents**
- Drive folder picker (which folders to index), indexer, `search_documents`, `send_document` (sends the file into the self-chat), `save_attachment_to_drive` with automatic folder choice (`Life OS/<Project>/`), `ask_documents` (retrieve chunks, answer with the file name cited).

**Phase 5: Contacts**
- One-time WhatsApp scan, LinkedIn/Instagram importers, merge review queue, contact pages, capture by chat, follow-up reminders in the weekly review.

**Later (not now):** move to an always-on server, reminders before events, deadline warnings, Google Calendar write-back for invites.

## 9. Conventions

- **Next.js 16 is newer than Claude's training data.** Before writing Next.js code, read the guide in `apps/web/node_modules/next/dist/docs/` (see `apps/web/AGENTS.md`). Key points already used here:
  - Cache Components is on. Database reads go through `db()` in `apps/web/src/lib/db.ts`, which calls `connection()` so pages are never prerendered with stale data. Components that read data or cookies sit inside `<Suspense>`.
  - Auth runs in `src/proxy.ts` (the old `middleware.ts` is renamed to `proxy`).
  - Settings come from the single `.env` at the repo root (loaded in `next.config.ts`).
- Database migrations run automatically when the web app starts (`src/instrumentation.ts`).
- **Windows PC notes (2026-11-27):** Node is v24. pnpm is installed per user with `npm install -g pnpm@10.28.0` (`corepack enable` needs admin). `better-sqlite3` is pinned to 12.x through `overrides` in `pnpm-workspace.yaml`, because 13.x has no prebuilt Windows binaries and the PC's Visual Studio Build Tools lack a Windows SDK. Never write files with Windows PowerShell 5.1 `Set-Content -Encoding utf8`: it adds a BOM, which breaks `package.json` for the bundler. Norton Web/Mail Shield on the PC re-signs HTTPS, so `.npmrc` sets `node-options=--use-system-ca` (Node then trusts the Windows certificate store); without it every Google API call fails with `UNABLE_TO_VERIFY_LEAF_SIGNATURE`. Claude's own shell is sandboxed: installs outside the project folder (e.g. `npm -g`) don't reach the real PC, so do those through the Terminal panel.
- Google client keys go into `.env` with `pnpm google:setup` (reads the downloaded `client_secret_*.json`), so the secret never has to be pasted anywhere.

- TypeScript `strict`. No `any` without a comment explaining why.
- Domain logic lives in `packages/core`. The web routes and the WhatsApp handler stay thin and call core services. That way WhatsApp and the dashboard always behave the same.
- Times are stored in UTC and shown in Europe/Amsterdam. Use one date library (`date-fns` + `date-fns-tz`).
- Every importer is idempotent and has a dry-run mode that prints what it would do.
- Migrations go through `drizzle-kit`. Never edit an applied migration.
- Write tests for: the WhatsApp send guard, the importers (with fixture files), the merge logic, the confirmation flow, and the agent tools (with a mocked Claude client).
- Commit small, working steps with clear messages.

## 10. Secrets, privacy, backups

- All secrets go in `.env` (gitignored): `ANTHROPIC_API_KEY`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `OWN_WHATSAPP_NUMBER`, `APP_PASSWORD`. Keep `.env.example` up to date without values.
- `data/` is gitignored: the database, WhatsApp auth, Google tokens and exports contain personal data. Never commit them, never paste them into issues, logs or prompts beyond what a task needs.
- The dashboard has a login (single password + secure cookie), even on localhost, because the PWA may later be reachable from the phone over the network.
- Only send Claude the data a request needs (e.g. matching chunks, not whole Drive folders).
- Nightly backup: copy the SQLite file to `data/backups/` (keep 14) and optionally to a private Drive folder.
- Contact data of other people stays on the user's machine and in their own Drive only.

## 11. Known risks

- **Unofficial WhatsApp:** the number could be restricted. Keep the footprint minimal (section 5). If that happens, the fallback is the official WhatsApp Cloud API with a separate number. Keep the gateway behind an interface (`MessagingChannel`) so it can be swapped.
- **Local hosting:** nothing runs while the laptop sleeps. Make start-up catch up (missed reviews, timetable refresh). Document how to start the app on login (macOS launchd / Windows Task Scheduler) once the platform is known.
- **Google OAuth "testing" mode:** refresh tokens expire after 7 days for unverified apps in testing. Either publish the OAuth app as "in production" for personal use or handle re-auth cleanly with a dashboard banner.

## 12. Open questions (ask the user when the relevant phase starts)

- ~~Q1~~ Answered 2026-11-27: **keep reading the primary calendar read-only.** After the import, the primary calendar is also a read-only overlay calendar; its refresh skips events already imported into the app, so only new invites show (dashed, not editable).
- ~~Q2~~ Answered 2026-11-27: **one project per course.** The user has 3 courses left, all at TU Delft: *Thesis*, *Thesis prep* and *Crowd Computing*.
- ~~Q3~~ Answered 2026-11-27: **Windows**. All user instructions use PowerShell. Auto-start later via Task Scheduler.
- **Q4:** Which Drive folders may be indexed for document Q&A?
- **Q5:** Default times for the evening and weekly reviews.

## 13. Context from earlier sessions

- The primary Google Calendar was read for 27 Nov–11 Dec 2026. The account has about 35 calendars, many of them imported RUG and TU Delft timetables (not yet read).
- All 11 Google Tasks lists were read through tasks.google.com in a signed-in browser (there is no Google Tasks connector). Nothing was changed in Calendar or Tasks.
- For the real import, use the Google Tasks API (`tasks.readonly` scope), not the browser.
- Repository: https://github.com/makig5/Life-Os (private). The Claude GitHub App is installed on it, so cloud sessions can push.
- A clickable mockup of every screen (web dashboard, phone app, WhatsApp chats) is at https://claude.ai/artifact/X75QKfqzwZF5CmYt2w758y. Use it as the visual reference for Phase 1 onward: sidebar navigation, a colour per project, timetable events drawn dashed and read-only, Inter for body text and Space Grotesk for headings.
- In WhatsApp's "Message yourself" chat, the assistant's replies are sent from the user's own account, so they appear on the same side as the user's messages. Every assistant reply therefore starts with a clear marker ("Life OS:").
