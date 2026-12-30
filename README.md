# Shared Lists

Offline-first shared lists as an installable PWA: React, Vite, TypeScript, Tailwind CSS, `vite-plugin-pwa` and Supabase.

## Setup

1. **Create a Supabase project** at <https://supabase.com>.
2. **Create the tables:** open the SQL editor, paste [`supabase/schema.sql`](supabase/schema.sql) and run it. It creates the tables, seeds "Grocery List", sets the access policies and enables Realtime (see [Password](#password) for the sign-in account). It is safe to run again.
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

## Push notifications

When someone adds, edits, checks off or deletes an item, or renames or deletes a list, the other devices get a notification and save the change for offline use, even if the app is closed. The app asks on each launch until notifications are turned on.

Do these in order. Replace `havxfcuabbivtulbxgji` if you use another Supabase project.

### 1. Generate VAPID keys

```bash
npx web-push generate-vapid-keys
```

You get a **public** and a **private** key. Generate them once and keep them: with new keys, every device has to enable notifications again. Never commit the private key.

### 2. Update the database

In the Supabase SQL editor, run the whole of `supabase/schema.sql` again. Do this **before** publishing the new app. Your data is kept.

### 3. Deploy the Edge Function and set its secrets

```bash
npx supabase login
npx supabase functions deploy notify-new-item --no-verify-jwt --project-ref havxfcuabbivtulbxgji
npx supabase secrets set --project-ref havxfcuabbivtulbxgji \
  VAPID_PUBLIC_KEY=your-public-key \
  VAPID_PRIVATE_KEY=your-private-key \
  VAPID_SUBJECT=mailto:you@example.com
```

`VAPID_SUBJECT` is a contact address that push services can use to reach you. Secrets can also be entered in the dashboard under **Edge Functions → Secrets**, which keeps the private key out of your shell history.

### 4. Create the Database Webhook

In the dashboard, open **Integrations → Database Webhooks** (enable webhooks if asked) and create a hook:

| Field | Value |
| --- | --- |
| Name | `notify-new-item` |
| Table | `changes` |
| Events | **Insert** only |
| Type | HTTP Request, `POST` |
| URL | `https://havxfcuabbivtulbxgji.supabase.co/functions/v1/notify-new-item` |
| Timeout | `5000` ms |

### 5. Publish the app

Add the **public** key as the GitHub repository secret `VITE_VAPID_PUBLIC_KEY` (and to `.env` for local use), then push to `main`.

### 6. Enable on each device

Open the app and tap **Enable Notifications**. On iPhone and iPad (iOS 16.4 or later), first use Share → Add to Home Screen and open the app from there.

### Good to know

- There is one notification per list, showing the latest changes. New items and deleted lists buzz; other changes update it quietly, where the phone allows.
- **Upgrading from the version that only announced new items:** run `schema.sql`, redeploy the function, and replace the webhook on `list_items` with the one above.
- A push service holds messages for an offline phone for up to four weeks, but may drop some if many pile up. The next sync fetches everything anyway.
- Delivery timing is up to the phone. Battery savers can delay it.
- The function address is public, but it only sends what it reads from your database, so it can't be used to push made-up messages.
- If a notification doesn't arrive, check **Edge Functions → notify-new-item → Logs**.

## Language

The app opens in Egyptian Arabic; each device can switch to English with the button at the top, and notifications follow that choice. All text is in [`src/lib/i18n.ts`](src/lib/i18n.ts). The installed app's name is Arabic for everyone.

## Everyday features

- **Undo:** deleted items can be restored for six seconds. Nothing is sent, and nobody is notified, until then.
- **Suggestions:** typing offers past items with their last quantity. Each device learns them from the items it has seen.
- **Duplicates:** adding something already on the list offers to raise its quantity; adding something already bought puts it back.
- **Names:** each device can give a name, shown under the items it adds and in notifications. It is a label, not a login. Needs the current `schema.sql` and Edge Function.

## Password

Everyone in the household shares one password. Supabase checks it, and the database refuses requests without it, including requests to receive notifications. A device asks once and then stays signed in, unless its browser data is cleared.

Set it up once in the Supabase dashboard:

1. **Authentication → Users → Add user → Create new user:** email `household@lists.local`, your password, and **Auto Confirm User** ticked. No mail is ever sent to this address.
2. **Authentication → Sign In / Providers:** turn off **Allow new users to sign up**.
3. Run `supabase/schema.sql`.

Use a long password. It is not stored in the code, in `.env` or in GitHub secrets.

To sign every device out (for example after losing a phone), change the password and delete the sessions in the SQL editor:

```sql
delete from auth.sessions
where user_id = (select id from auth.users where email = 'household@lists.local');
-- Also stop notifications; devices that sign in again can re-enable them.
delete from public.push_subscriptions;
```

A device already signed in can keep its access for up to an hour after that.

## Protection against misuse

- Typed text is only ever shown as text, never run as code.
- The built page has a Content Security Policy: it runs only its own scripts and connects only to itself and your Supabase project.
- The database caps names (80 characters for lists, 200 for items), quantities (9999) and totals (100 lists, 2000 items).

## How offline sync works

- The screen is always drawn from IndexedDB (`lists_cache`, `list_items_cache`), which the app and the service worker share. Data from earlier versions is moved out of `localStorage` automatically.
- Every change is applied there first and added to `offline_sync_queue`. Repeated changes to one record are merged.
- Syncing sends the queue in order, then downloads fresh data and replays anything still pending on top of it.
- It runs on launch, after each change, on reconnect, when the app becomes visible, every 30 minutes, and from the sync button. Failed attempts retry with increasing delays.
- Other devices' changes arrive live through Supabase Realtime.

### Limits

- **Conflicts:** only changed fields are sent. If two devices change the same field, the one that syncs last wins, even if its edit was made earlier.
- **Rejected changes:** a change the database can never accept (such as adding to a list someone else deleted) is discarded, and the app says so.
- **Background sync:** Periodic Background Sync exists only in Chromium, for installed apps. The server login belongs to the app, so the service worker only tells *open* windows to sync. A closed app gets new items through push and does a full sync when next opened.
- **Install button:** appears only in browsers that fire `beforeinstallprompt`. On iOS use Share → Add to Home Screen.
