# Deploy RecoverIQ on Render

The repository ships a production `Dockerfile`, `docker-entrypoint.sh` and `render.yaml`.
The entrypoint creates and seeds the SQLite demo database on first boot, installs the
audit triggers, then starts Next.js on `$PORT`.

## Option A — Blueprint (fastest)

1. In Render: **New → Blueprint**.
2. Connect the GitHub repo `varunshah5698/RecoveryIq` and branch `main`.
3. Render reads `render.yaml` and creates one Docker web service:
   - plan: free, region: singapore (change if you prefer another region)
   - health check: `/login`
   - secrets `AUTH_SECRET`, `DATA_ENCRYPTION_KEY`, `PAYMENT_WEBHOOK_SECRET` generated automatically
4. Apply. The first build takes a few minutes; the first boot seeds the demo data
   (roughly 30–90 seconds) before the server starts.
5. Open the service URL and sign in with a demo account (see README), e.g.
   `executive@recoveriq.demo` / `Demo@1234`.

## Option B — Manual web service

- **New → Web Service**, connect the repo.
- Language: **Docker**, Dockerfile path: `./Dockerfile`.
- Plan: free.
- Environment variables (required):
  - `DATABASE_URL=file:/app/data/recoveriq.db`
  - `AUTH_SECRET=<long random string>` (Render can generate it)
  - `DATA_ENCRYPTION_KEY=<long random string>` (falls back to `AUTH_SECRET`)
  - `PAYMENT_WEBHOOK_SECRET=<random string>`
- Health check path: `/login`.

The container reads `PORT` from Render automatically; do not hard-code 3000.

## Persistence

Free instances use an ephemeral filesystem. The database is recreated and
reseeded on every deploy or cold start, so any changes made in the UI are lost.

For durable data:

1. Upgrade the service to a paid instance type.
2. Add a disk in Render: name `recoveriq-data`, mount path `/app/data`, size 1 GB
   (or uncomment the `disk` block in `render.yaml`).
3. Keep `DATABASE_URL=file:/app/data/recoveriq.db` and keep the generated
   `AUTH_SECRET` / `DATA_ENCRYPTION_KEY` unchanged. Rotating the encryption key
   makes previously encrypted values unreadable.

The image still runs `prisma db push` on every boot, so new schema changes apply
to an existing disk without wiping it.

## Notes

- Nothing in the image needs a local `.env`; Render provides environment values.
  `.env` is git-ignored and never shipped.
- Messaging is a sandbox: no real SMS/WhatsApp/email is delivered. Payments are
  created against a sandbox gateway and verified locally.
- The app only needs outbound access during the build (npm registry). No external
  database is required.
- Logs from seeding and the server appear in Render's **Logs** tab.
