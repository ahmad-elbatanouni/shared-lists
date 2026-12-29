# Shared Lists

Offline-first shared lists as an installable PWA: React, Vite, TypeScript, Tailwind CSS, `vite-plugin-pwa` and Supabase.

## Setup

1. **Create a Supabase project** at <https://supabase.com>.
2. **Create the tables:** open the SQL editor, paste [`supabase/schema.sql`](supabase/schema.sql) and run it. It creates the tables, seeds "Grocery List", sets the access policies and enables Realtime. It is safe to run again.
3. **Add credentials:** copy `.env.example` to `.env` and fill in the project URL and anon key (Settings → API). Use the *anon* (publishable) key, never the service-role key.
4. **Run:**

   ```bash
   npm install
   npm run dev
   ```

Without credentials the app still runs, keeping lists on the current device only.

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server (no service worker) |
| `npm test` | Unit tests for the offline queue |
| `npm run build` | Type-check and build into `dist/` |
| `npm run preview` | Serve the build, including the service worker |

## Deploy to GitHub Pages

1. Push this folder to a GitHub repository, on the `main` branch.
2. **Settings → Secrets and variables → Actions:** add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
3. **Settings → Pages → Source:** choose **GitHub Actions**.
4. Push to `main`, or run the workflow by hand from the Actions tab.

All paths are relative, so it works under `https://<user>.github.io/<repo>/`.

## Who can see the data

There are no accounts. The anon key is part of the published JavaScript, and the policies allow it to read, change and delete **every** list. Anyone who finds the site can do the same; `?list=` only chooses which list opens and does not restrict access. Don't store anything private.

## Protection against misuse

- Typed text is only ever shown as text, never run as code.
- The built page has a Content Security Policy: it runs only its own scripts and connects only to itself and your Supabase project.
- The database caps names (80 characters for lists, 200 for items), quantities (9999) and totals (100 lists, 2000 items).

## How offline sync works

- The screen is always drawn from `localStorage` (`lists_cache`, `list_items_cache`).
- Every change is applied there first and added to `offline_sync_queue`. Repeated changes to one record are merged.
- Syncing sends the queue in order, then downloads fresh data and replays anything still pending on top of it.
- It runs on launch, after each change, on reconnect, when the app becomes visible, every 30 minutes, and from the sync button. Failed attempts retry with increasing delays.
- Other devices' changes arrive live through Supabase Realtime.

### Limits

- **Conflicts:** only changed fields are sent. If two devices change the same field, the one that syncs last wins, even if its edit was made earlier.
- **Rejected changes:** a change the database can never accept (such as adding to a list someone else deleted) is discarded, and the app says so.
- **Background sync:** Periodic Background Sync exists only in Chromium, for installed apps. The service worker can't read `localStorage`, so it only tells *open* windows to sync. A closed app syncs when next opened.
- **Install button:** appears only in browsers that fire `beforeinstallprompt`. On iOS use Share → Add to Home Screen.
