# Putting Bandwagon online

One server runs the website, the accounts and the live nights. It needs to be always reachable, so it goes on a host.
Run **one** copy only: it keeps the night in memory, so two copies would each see a different night.

## Free: Supabase + Render

Supabase keeps the accounts, crews and photos. Render runs the server and the website.

### 1. Supabase (where things are saved)

1. Make an account at supabase.com and create a project. Any name; pick a region near you.
2. Open **SQL Editor**, paste in everything from `supabase.sql`, and press **Run**.
3. Keep these two ready for the next part:
   - **Project URL**, from the **Connect** button: `https://something.supabase.co`
   - **Secret key**, from **Settings > API Keys**: starts with `sb_secret_`. Not the publishable one.

The secret key opens everyone's data. Only paste it into Render: never into the code, GitHub or a chat.

### 2. Render (what runs it)

1. Make an account at render.com, signing in with GitHub.
2. **New > Blueprint**, then pick the Bandwagon repo. It reads `render.yaml`.
3. It asks for `SUPABASE_URL` and `SUPABASE_SECRET_KEY`. Paste in the two from above and deploy.
4. When it's live, Render shows the address, like `https://bandwagon.onrender.com`. That's the website.

If the deploy fails, open its **Logs**: the server says what's wrong with the Supabase settings.

### What free means

- With nobody on it for 15 minutes, Render puts the server to sleep. The next visit takes about a minute to load. An open app keeps it awake.
- Supabase pauses a project after about a week without use. Press restore in its dashboard, then restart the service on Render.
- Supabase's free photo space is 1 GB. Photos are never deleted, so it fills up eventually.
- Every push to `main` restarts the server. Don't push while a crew is out: the last few moves could be lost.

## Paid: a host with a disk

On Railway (about $5 a month) or similar, the server never sleeps and needs no Supabase: it saves to a disk.
Deploy the GitHub repo, attach a volume at `/data`, and generate a domain. Without the volume, everything is wiped on each update.

## Point the apps at it

1. Put the address in `.env.release`, with no slash at the end:
   ```
   VITE_API_URL=https://bandwagon.onrender.com
   ```
2. Build the store versions:
   ```bash
   npm run android:release
   ```
   ```bash
   npm run ios:release
   ```
   These refuse to run until `.env.release` has an https address. `npm run android` and `npm run ios` still point at the server on your Mac, for testing.

## Backups

Free Supabase projects have no automatic backups. Now and then, open **Table Editor > bandwagon_data** and export it as CSV, and download the photos from **Storage**.

## Settings

| Setting   | What it does                                | Default         |
|-----------|---------------------------------------------|-----------------|
| `PORT`    | where it listens (hosts set this)           | 8080            |
| `DATA_DIR`| where accounts and photos are kept          | `./server-data` |
| `SUPABASE_URL`, `SUPABASE_SECRET_KEY` | save to Supabase instead of `DATA_DIR` | not set |
| `WEB_DIR` | the built web app it also serves            | `./dist`        |

## Already in place

- Logins use tokens, never cookies. Passwords are stored as scrypt hashes, never as plain text.
- After 8 wrong passwords, that login is locked for 15 minutes.
- Sealed photos can only be opened by the person who took them until the debrief.
- Upload size limits: 8 MB per photo, 64 KB per live message.
- On a restart the latest data is saved first. If Supabase can't be reached, the server keeps trying.
- On Render, the server refuses to start without the Supabase settings, so accounts can't be saved somewhere that gets wiped.
