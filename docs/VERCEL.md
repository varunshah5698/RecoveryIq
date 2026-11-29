# Deploy RecoverIQ on Vercel

Vercel runs the app as serverless functions with an **ephemeral filesystem**, so a
local SQLite file cannot be the database. RecoverIQ keeps the same schema and SQL
by using [Turso](https://turso.tech) (hosted libSQL, SQLite-compatible). The app
switches to Turso automatically when `TURSO_DATABASE_URL` is set; local dev and
Docker keep using the SQLite file.

## 1. Create the database

Create a database in the Turso dashboard, or with the Turso CLI:

```bash
turso db create recoveriq
turso db show recoveriq --url
turso db tokens create recoveriq
```

## 2. Apply the schema and demo data (one time, from your machine)

Use the **same** `AUTH_SECRET` and `DATA_ENCRYPTION_KEY` that you will set on
Vercel — seeded fields are encrypted with them.

```bash
TURSO_DATABASE_URL="libsql://recoveriq-<org>.turso.io" \
TURSO_AUTH_TOKEN="<token>" \
pnpm turso:setup
```

This generates the schema with `prisma migrate diff`, applies it through libSQL,
seeds the demo dataset only when the database is empty, and installs the
append-only audit triggers. Re-running it is safe: DDL and seeding are skipped
when data already exists.

> Prisma Migrate cannot target Turso directly. After a schema change, reset the
> Turso database (or create a new one) and run `pnpm turso:setup` again.

## 3. Import the repo on Vercel

Vercel auto-detects Next.js; no `vercel.json` is required. Add these environment
variables (Production and Preview):

| Variable | Value |
| --- | --- |
| `TURSO_DATABASE_URL` | `libsql://…` from step 1 |
| `TURSO_AUTH_TOKEN` | token from step 1 |
| `AUTH_SECRET` | long random string — same as during `turso:setup` |
| `DATA_ENCRYPTION_KEY` | long random string — same as during `turso:setup` |
| `PAYMENT_WEBHOOK_SECRET` | random string |
| `NEXT_PUBLIC_APP_URL` | `https://<your-app>.vercel.app` (optional) |

`DATABASE_URL` is not needed on Vercel; the libSQL adapter replaces it at runtime.
The build only runs `prisma generate && next build`, which does not connect to a
database.

## 4. Deploy

Deploy the `main` branch. Sign in with a demo account (see README), e.g.
`executive@recoveriq.demo` / `Demo@1234`.

## Notes

- Turso and Vercel Hobby are free for demos; check their terms for commercial use.
- The Turso token is server-only. Never prefix it with `NEXT_PUBLIC_`.
- Messaging and payments are sandboxed exactly as they are locally.
- Serverless functions reuse Prisma clients per instance; Turso handles the
  connections over HTTP, so no pooler is required.
- If `TURSO_DATABASE_URL` is missing on Vercel, the app fails with a clear error
  instead of writing to a throwaway file.
