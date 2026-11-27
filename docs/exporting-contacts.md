# Exporting your contacts from LinkedIn and Instagram

Neither LinkedIn nor Instagram lets apps read your contacts directly, but both let you download your own data. Do this once now, and again whenever you want to refresh (every few months is enough). Menu names change from time to time; if a step looks different, look for "Download your data" or "Get a copy of your data".

## LinkedIn (gives name, company, position, profile URL and sometimes email)

1. Open linkedin.com on a computer and sign in.
2. Click your photo (**Me**) at the top, then **Settings & Privacy**.
3. Choose **Data privacy**, then **Get a copy of your data**.
4. Select **"Want something in particular?"** and tick only **Connections**.
5. Click **Request archive** and enter your password.
6. LinkedIn emails you when it is ready (usually within 10 minutes, at most 24 hours). Download the ZIP.
7. Inside the ZIP, find **`Connections.csv`**. Put it in `data/imports/linkedin/` in the app folder. The app imports it from the Contacts page.

Note: email addresses only appear for people who allow it in their own settings.

## Instagram (gives usernames and profile links only)

1. Open the Instagram app, go to your profile, tap the menu (☰), then **Accounts Center**.
2. Tap **Your information and permissions**, then **Download your information**.
3. Tap **Download or transfer information** and pick your Instagram account.
4. Choose **Some of your information**, then tick **Followers and following**.
5. Choose **Download to device**, set the date range to **All time** and the format to **JSON** (not HTML), then tap **Create files**.
6. Instagram emails you when it is ready (this can take from minutes to a few days). Download the ZIP within 4 days, before the link expires.
7. In the ZIP, open `connections/followers_and_following/` and copy `followers_1.json` and `following.json` to `data/imports/instagram/`.

Instagram only gives usernames, so the app shows them as "unmatched handles" that you can link to existing contacts or turn into new ones.

## WhatsApp

You don't need an export. When you first link WhatsApp, the app runs a one-time, read-only scan of your contact list. It saves names, numbers and profile "about" text, never message contents.
