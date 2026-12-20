# Deploying Dynarock Sales

Target setup:

| Part | Address | Where |
| --- | --- | --- |
| Web app (Next.js) | `https://sales.dynarock.in` | Vercel, or the same server as the API |
| API (Hono + workers) | `https://api.sales.dynarock.in` | Google Cloud Run, paid per request: follow [deploy/gcp](../deploy/gcp/README.md). Or an always-on server, covered in section 1 |
| Database | MongoDB Atlas, database `dynarock_sales` | Already set up |
| Mail | `sales@dynarock.in` through the Gmail API | Already set up ([gmail-setup.md](gmail-setup.md)) |

Both addresses are on `dynarock.in`, so the sign-in cookie works across them with no extra configuration.

> **Background work needs one of two setups.** On Cloud Run, the container stops when idle and Cloud Scheduler calls `/internal/tick` every minute (`WORKER_MODE=cron`). On your own server, the API must run all the time (`WORKER_MODE=timers`, the default). With neither, new mail isn't fetched and follow-ups aren't sent.

## 1. API on your own server

Requirements: Node 22.13 or newer (or Docker), and port 5000 behind HTTPS.

**With Docker** (from the repo root):

```bash
docker build -t dynarock-sales-api ./backend
docker run -d --name dynarock-api --restart unless-stopped --env-file backend/.env -p 5000:5000 dynarock-sales-api
```

**Without Docker:**

```bash
cd backend
npm ci
npm run build
NODE_ENV=production node dist/server.js   # keep it running with pm2 or systemd
```

Put a reverse proxy (Caddy, nginx, or the platform's own) in front for HTTPS. With Caddy the whole config is:

```text
api.sales.dynarock.in {
    reverse_proxy localhost:5000
}
```

### Production `backend/.env`

Start from your local `.env` and change these:

```bash
NODE_ENV=production
PORT=5000
FRONTEND_ORIGIN=https://sales.dynarock.in
API_PUBLIC_URL=https://api.sales.dynarock.in
GOOGLE_REDIRECT_URI=https://api.sales.dynarock.in/api/v1/mailbox/oauth/callback
TRUST_PROXY=true
# COOKIE_SECURE is on automatically in production.
```

Keep the same `MONGODB_URI`, `ENCRYPTION_KEY`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` and `GEMINI_API_KEY`. **Never change `ENCRYPTION_KEY` once the mailbox is connected**: the saved Google login can only be read with that key.

Health checks: `GET /healthz` (process is up) and `GET /readyz` (the database answers).

## 2. Web app

**On Vercel:** import the repo, set **Root Directory** to `frontend`, and add the environment variable:

```bash
NEXT_PUBLIC_API_URL=https://api.sales.dynarock.in
```

Then add the domain `sales.dynarock.in` in the project settings.

**On the same server (Docker):**

```bash
docker build -t dynarock-sales-web --build-arg NEXT_PUBLIC_API_URL=https://api.sales.dynarock.in ./frontend
docker run -d --name dynarock-web --restart unless-stopped -p 3000:3000 dynarock-sales-web
```

`NEXT_PUBLIC_API_URL` is baked in at build time, so rebuild the web app whenever it changes.

## 3. DNS (at your domain provider)

| Name | Type | Points to |
| --- | --- | --- |
| `sales` | CNAME | `cname.vercel-dns.com` (Vercel), or an A record to your server |
| `api.sales` | A | Your API server's IP address |

## 4. Google and Gmail

1. In Google Cloud → **Clients → Dynarock Sales API**, make sure `https://api.sales.dynarock.in/api/v1/mailbox/oauth/callback` is under **Authorized redirect URIs**. It's already added if you followed the earlier steps.
2. **Create a new client secret** (Add secret), put it in the production `.env`, then disable the old one. The old secret was shared in chat during setup.
3. In admin.google.com, check that DKIM is on for `dynarock.in`, and that SPF and DMARC records exist ([gmail-setup.md](gmail-setup.md), step 7).
4. Sign in to `https://sales.dynarock.in` as an admin and go to **Settings → Shared mailbox → Connect Gmail**. Each server keeps its own connection in the database, so connect again after moving to a new database.

## 5. MongoDB Atlas

- **Network Access:** add the API server's IP address. Avoid `0.0.0.0/0`.
- **Database Access:** give the app its own user with a strong password and access only to `dynarock_sales`. Don't reuse the password shared during setup.
- Backups: see [Backup and recovery](#backup-and-recovery).

### Daily limits

`USER_DAILY_SEND_LIMIT` (200), `MAILBOX_DAILY_SEND_LIMIT` (1500) and `AI_DAILY_CALL_LIMIT` (1500) cap sending and AI use per day, India time. Google Workspace allows about 2,000 emails a day per mailbox, so keep the mailbox limit below that. These are starting values: an admin can change them later in **Settings → Sending limits**.

The bootstrap admin password must be your own and at least 16 characters in production; the API won't start with the example one.

## 6. Windows app

```powershell
cd frontend
npm ci
npm run desktop:package
```

The installer is written to `frontend/release/Dynarock-Sales-Setup-<version>-x64.exe`. It installs for the current user, needs no admin rights and opens `https://sales.dynarock.in`.

**Code signing.** Without a certificate, Windows SmartScreen shows "Windows protected your PC" on first run. With one, set `CSC_LINK` (path to the `.pfx`) and `CSC_KEY_PASSWORD` in the shell before packaging. Keep both out of the repository.

**Automatic updates** are off until you choose where to host them:

1. Create an HTTPS folder that only your team can write to, for example `https://sales.dynarock.in/desktop/`.
2. Set `DYNAROCK_UPDATE_URL` to that folder and run `npm run desktop:package`.
3. Upload `latest.yml`, the `.exe` and the `.exe.blockmap` from `frontend/release`.
4. For each release, raise `version` in `frontend/electron/package.json`, package again and upload the three files.

Installed copies check every six hours, download in the background and install when the app quits. Copies built without `DYNAROCK_UPDATE_URL` never check, so people who have one must install the first update-enabled version by hand. Sign the app before turning updates on.

Most changes don't need a new installer: the window loads the hosted site, so a web deploy reaches everyone.

## 7. After the first deploy

1. Sign in with the bootstrap admin (`BOOTSTRAP_ADMIN_EMAIL`), then **change the password** in Settings.
2. Connect Gmail (**Settings → Shared mailbox**).
3. Invite the sales team (Team).
4. Fill in **Settings → Company and branding** (logo, colour, address, demo link) and send yourself a test.
5. Check **Settings → Follow-up automation** (send window, daily limit) and **Sending limits**.
6. Read through the Knowledge facts and the starter Templates.
7. Send yourself a test email, reply to it, and check it appears in the Inbox with an AI label.

## Backup and recovery

Everything the app stores (people, emails, drafts, files, settings, the encrypted Gmail login) is in the one MongoDB database. Gmail keeps its own copy of every email.

Atlas takes snapshots on paid tiers. On the free tier, run a daily dump from a machine you control, using a read-only database user:

```bash
mongodump --uri "$BACKUP_MONGODB_URI" --db dynarock_sales --gzip --archive="dynarock_sales-$(date +%F).gz"
```

Keep at least 14 days, store them encrypted and away from the server, and store `ENCRYPTION_KEY` separately. A backup contains client emails, so treat it as confidential.

To practise a restore, load it under a different name and look at it there. Never restore over the live database to test:

```bash
mongorestore --uri "$RESTORE_MONGODB_URI" --gzip --archive=dynarock_sales-2026-12-19.gz \
  --nsFrom "dynarock_sales.*" --nsTo "dynarock_sales_restore.*"
```

To recover for real:

1. Stop the API, so no follow-ups are sent from old data.
2. Restore to a new database and point `MONGODB_URI` at it.
3. Open `/readyz`, then sign in and pause automation straight away (**Settings → Follow-up automation**). On the Follow-ups page, cancel anything that already went out after the backup was taken, then turn automation back on.
4. If `ENCRYPTION_KEY` was lost, set a new one and connect Gmail again.

| If this happens | Do this |
| --- | --- |
| The only admin is locked out | Set `BOOTSTRAP_ADMIN_PASSWORD` in `backend/.env`, then run `npm run admin:reset-password` in `backend` |
| Gmail shows as disconnected | Settings → Shared mailbox → Connect Gmail; mail received meanwhile is fetched on reconnect |
| An email says the server stopped while sending it | Check **Sent** before sending it again |
| A bad release | Run the previous image; new fields are optional, so older versions still read the data |

## Running more than one API instance

It's safe. Gmail sync and the follow-up sender each take a lock in MongoDB, so only one instance runs them at a time. The rate limiter is per instance, though, so put the instances behind one proxy, or use a shared store, if you need exact limits.

## Updating

```bash
git pull
docker build -t dynarock-sales-api ./backend && docker rm -f dynarock-api && docker run -d --name dynarock-api --restart unless-stopped --env-file backend/.env -p 5000:5000 dynarock-sales-api
```

There are no database migrations to run: MongoDB indexes are created when the API starts.

## Production checklist

- [ ] `NODE_ENV=production`, HTTPS on both addresses, `TRUST_PROXY=true` behind the proxy
- [ ] `FRONTEND_ORIGIN`, `API_PUBLIC_URL` and `GOOGLE_REDIRECT_URI` use the live addresses
- [ ] New Google client secret created and the old one disabled; new database password
- [ ] `ENCRYPTION_KEY` stored in a password manager, separate from the backups
- [ ] The API's database user can only reach `dynarock_sales`; network access limited to the server
- [ ] SPF, DKIM and DMARC pass for `dynarock.in` on a test email
- [ ] A daily backup runs, and one restore has been practised
- [ ] Uptime checks on `/healthz` and `/readyz`; logs kept somewhere searchable
- [ ] Bootstrap admin password changed; a second admin exists
- [ ] Branding, send window and daily limits reviewed
- [ ] One real email sent, answered, labelled and followed up, using your own addresses
- [ ] Windows installer signed and tried on a clean PC, including a notification
