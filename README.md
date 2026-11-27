# Life OS

Your calendar, tasks, projects, contacts and documents in one place, with a WhatsApp assistant (coming in Phase 2). See `CLAUDE.md` for the full plan.

These steps are for **Windows**. You only do steps 1–5 once.

## 1. Install the tools

Skip this step if Node.js 22 and Git are already installed.

1. Install **Node.js 22 LTS** from https://nodejs.org (choose "LTS", keep the default options).
2. Install **Git** from https://git-scm.com/download/win (keep the default options).
3. Open **PowerShell** (Start menu, type "PowerShell") and run:

```bash
corepack enable
```

If it says "access denied" (EPERM), install pnpm for your user instead. This needs no administrator rights:

```bash
npm install -g pnpm@10.28.0
```

## 2. Download the code

In PowerShell, go to your Desktop and download the project there:

```bash
cd ([Environment]::GetFolderPath("Desktop"))
```

```bash
git clone https://github.com/makig5/Life-Os.git
```

```bash
cd Life-Os
```

```bash
pnpm install
```

If pnpm asks to download itself, answer `Y`.

## 3. Create your settings file

```bash
copy .env.example .env
```

```bash
notepad .env
```

Fill in `APP_PASSWORD` with a long password you'll use to log in to the dashboard. Save and close Notepad. You'll add the Google values in the next step.

## 4. Connect Google (one-time set-up in Google Cloud)

This lets the app read your calendars and tasks, and later your Drive. It is your own private "app", only you use it.

1. Go to https://console.cloud.google.com and sign in with the Google account you want to use.
2. At the top, click the project picker > **New project**. Name it `Life OS` and click **Create**. Make sure it is selected.
3. Turn on the APIs. Open each link, check that the `Life OS` project is selected, and click **Enable**:
   - https://console.cloud.google.com/apis/library/calendar-json.googleapis.com
   - https://console.cloud.google.com/apis/library/tasks.googleapis.com
   - https://console.cloud.google.com/apis/library/drive.googleapis.com
4. Set up the consent screen: go to **APIs & Services > OAuth consent screen** (it may be called **Google Auth Platform**). Click **Get started**:
   - App name: `Life OS`. Support email: your email.
   - Audience: **External**.
   - Contact email: your email. Accept the policy and click **Create**.
5. Under **Audience**, click **Publish app** and confirm. This stops Google from logging you out every 7 days. Nobody else can use it; Google will just show you an "unverified app" warning when you connect, which is expected.
6. Create the keys: go to **Clients** (or **Credentials**) > **Create client**:
   - Application type: **Web application**. Name: `Life OS local`.
   - Under **Authorized redirect URIs**, click **Add URI** and paste exactly:
     `http://localhost:3000/api/google/callback`
   - Click **Create**.
7. In the window that shows the new client, click **Download JSON** (it saves a `client_secret_….json` file to your Downloads folder). Then, in the project folder, run:

```bash
pnpm google:setup
```

It copies the Client ID and Client secret into `.env` without showing the secret. After that you can delete the downloaded JSON file.

## 5. Start the app

```bash
pnpm dev
```

Wait until it says **Ready**, then open http://localhost:3000 in your browser.

1. Log in with your `APP_PASSWORD`.
2. Click **Connect Google** and pick your account.
3. Google warns "Google hasn't verified this app". Click **Advanced** > **Go to Life OS (unsafe)**. This is your own app, so that's fine.
4. Tick all the boxes and click **Continue**.

You should see: *Connected as you@gmail.com. I can see N calendars and M task lists.* If so, Phase 0 works.

To stop the app, click in the PowerShell window and press `Ctrl + C`.

## Every day after that

```bash
cd ([Environment]::GetFolderPath("Desktop") + "\Life-Os")
```

```bash
pnpm dev
```

## Getting updates

When Claude has built something new:

```bash
git pull
```

```bash
pnpm install
```

Then start the app again. The database updates itself on start.

## Where your data is

Everything personal is in the `data` folder (database, Google sign-in). It is never uploaded to GitHub. Back it up by copying that folder.

## If something goes wrong

- **"Missing GOOGLE_CLIENT_ID"**: step 4.7 isn't done, or `.env` wasn't saved.
- **"redirect_uri_mismatch" from Google**: the redirect URI in step 4.6 isn't exactly `http://localhost:3000/api/google/callback`.
- **"Google sign-in expired"**: click Connect Google again. If it keeps happening, check step 4.5.
- **Anything else**: copy the red text from PowerShell and paste it to Claude.
