# Putting the Bandwagon server online

The phone apps need a server that's always on, so crews can sign up, join a night and share photos.
Everything for that is ready here: the server runs on its own with `npm run server`, and the `Dockerfile` builds it for a host.

## What it stores

All accounts, crews and nights are kept in one file, `db.json`, and photos go in a `photos` folder. Both live in the folder named by `DATA_DIR`.
On a host, that folder **must be a persistent disk** (most hosts call it a *volume*). Otherwise everything is wiped every time the server restarts or you update it.

Run **one** copy of the server. It keeps the night in memory, so two copies would each see a different night.

## Recommended: Railway

Railway runs the Dockerfile as it is and has volumes. The Hobby plan costs about $5 a month.

1. Make an account at railway.com. Signing in with GitHub is easiest.
2. **New Project → Deploy from GitHub repo → Bandwagon.** Let Railway see the repo if it asks.
   It finds `railway.json` and the `Dockerfile` and starts building. That takes a few minutes the first time.
3. **Volume:** on the project canvas, right-click the service → *Attach volume*, mount path `/data`.
4. **Address:** open the service → *Settings → Networking → Generate domain*. You get an https address like `https://bandwagon-production.up.railway.app`.
5. Open `https://<your address>/healthz`. It should say `ok`. The address on its own is the Bandwagon website.

Every push to `main` on GitHub redeploys it. Data on the volume stays.

Fly.io (with a volume mounted at `/data`) or Render (a paid instance with a disk at `/data`) also work with the same Dockerfile.

## Point the apps at it

1. Put the address in `.env.release`, with no slash at the end:
   ```
   VITE_API_URL=https://bandwagon-production.up.railway.app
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

Download a copy of `db.json` and the `photos` folder from the volume now and then (Railway: *Volume → Backups*). If the volume is lost, so is everyone's account.

## Settings

| Setting   | What it does                                | Default         |
|-----------|---------------------------------------------|-----------------|
| `PORT`    | where it listens (hosts set this)           | 8080            |
| `DATA_DIR`| where accounts and photos are kept          | `./server-data` |
| `WEB_DIR` | the built web app it also serves            | `./dist`        |

## Already in place

- Logins use tokens, never cookies. Passwords are stored as scrypt hashes, never as plain text.
- After 8 wrong passwords, that login is locked for 15 minutes.
- Sealed photos can only be opened by the person who took them until the debrief.
- Upload size limits: 8 MB per photo, 64 KB per live message.
- On a restart the latest data is written to disk first.
