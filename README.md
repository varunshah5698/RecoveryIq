# RecoverIQ

**Recovery Intelligence. Reimagined.**

RecoverIQ is a complete, production-minded prototype of an AI-assisted debt collection and recovery platform for banks and NBFCs. It combines explainable risk scoring, field-force operations, digital self-cure, verified payments, promise-to-pay intelligence, borrower sentiment and an append-only audit trail around **one shared case record**.

> **Demo notice.** Every borrower, loan, agent, payment and message in this repository is synthetic. RecoverIQ does not claim a real bank partnership, a live payment gateway, a credit-bureau connection or a trained machine-learning model. Sandbox adapters are labelled wherever they appear.

---

## Quick start

Requirements: Node.js 22+, pnpm 10+ (or npm), and a modern browser.

```bash
cd ~/Desktop/RecoveryIq
pnpm install
cp .env.example .env

# Generate real secrets (macOS/Linux)
node -e "console.log('AUTH_SECRET=' + require('crypto').randomBytes(48).toString('base64url'))" >> .env
node -e "console.log('DATA_ENCRYPTION_KEY=' + require('crypto').randomBytes(48).toString('base64url'))" >> .env

pnpm setup      # prisma db push + demo seed + audit triggers
pnpm dev        # http://localhost:3000
```

If you already have a `.env`, replace the placeholder `AUTH_SECRET` and `DATA_ENCRYPTION_KEY` values before starting.

### Demo accounts

Password for every account: **`Demo@1234`**

| Role | Email | Scope |
| --- | --- | --- |
| Executive | `executive@recoveriq.demo` | Portfolio-wide |
| Level-1 Manager | `l1.manager@recoveriq.demo` | West region |
| Level-2 Manager | `l2.manager@recoveriq.demo` | Mumbai branch |
| Field Agent | `agent@recoveriq.demo` | Assigned cases only |

The sign-in page also offers one-click role selection. Managers and executives can open **Agent workspace** to preview the mobile experience read-only.

### Useful scripts

```bash
pnpm dev            # development server
pnpm build          # prisma generate + production build
pnpm start          # production server
pnpm db:reset       # stop the dev server first; reset + reseed the demo database
pnpm db:triggers    # reinstall append-only audit triggers after a schema push
pnpm test           # 51 unit + database-integrity tests
pnpm test:e2e       # Playwright smoke and workflow tests
pnpm lint
pnpm typecheck
```

---

## What is included

### Public experience

The landing page was rebuilt with the [unslop](https://github.com/heydamir/unslop) method (CC BY 4.0, Damir Sokolovsky): quiet chrome, one bright element, one idea per section, no card grid.

- **Direction** — product: recovery software for banks and NBFCs. Character: exact, sober, quietly technical. World: paper case files and ledger rows. Moments: the hero case file and the scored factor list. Signature: mono case IDs and receipts.
- **Hero** — an asymmetric split: the claim on the left, one illustrative case file on the right showing a masked borrower, the score, the routing decision and a verified payment. No 3D blob, no badge pills, no avatar rows.
- **Structure** — six sections in seven screens: how it works (four numbered rows), the scroll-driven **Recovery Universe**, the seven modules as an index list, scoring with the factor breakdown, security as a two-column definition list, and one closing call to action. The earlier version ran 12.7 screens with 1,136 words and 100 pill elements; this one is ~7 screens and under 700 words, and an E2E test guards both limits.
- Scroll-driven **Recovery Universe**: a real React Three Fiber scene driven by GSAP ScrollTrigger across six states — scattered records, one case, risk scored, channel chosen, payment verified, portfolio in view — with reduced-motion and mobile fallbacks. The 3D canvas is not mounted on small screens.
- Typography: Space Grotesk for interface and display, JetBrains Mono for case IDs, figures and meta. One accent (lime) used on the verified-payment mark only.
- Premium split-screen login, forgot-password and single-use reset flows.
- Live sandbox payment page at `/pay/[token]`.

### Central command centre

Twelve KPIs, ten analytics views, real period-over-period comparisons (no invented growth rates), an operational feed and drill-down links. Period filter: 7d / 30d / 90d / MTD / QTD / YTD.

### Seven operational modules

1. **Portfolio & case management** — CSV/XLSX import with column mapping, validation, duplicate detection, previews, error reports and history; server-paginated case explorer; 12-tab case file; assignment, status, follow-up, disputes, escalation and audited export.
2. **Risk intelligence** — deterministic, explainable scoring with factor contributions, rule versions, risk heatmap, exposure analysis, channel routing and manager overrides.
3. **Allocation & field operations** — territory-aware agent ranking, workload balancing, city-level field map, visit verification and agent profiles.
4. **Digital recovery** — SMS/WhatsApp/email campaigns with templates, approval workflow, consent, quiet hours, frequency caps, sandbox delivery events and cost analytics.
5. **Payments & PTP intelligence** — secure links, signed webhooks, idempotency, duplicate prevention, receipts, reconciliation exceptions, refunds and promise-to-pay tracking with broken-promise automation.
6. **Borrower sentiment** — verbatim multilingual statements, browser speech-to-text capture, rule-based classification, India map, city/state aggregation with sample sizes and explicit caveats.
7. **Compliance, audit & security** — append-only audit trail protected by SQLite triggers, least-privilege permission matrix, contact-compliance monitoring, export monitoring and retention notes.

### Agent mobile workspace

`/agent` is a mobile-first PWA-style workspace with a prioritised worklist, GPS check-in/check-out, borrower notes (typed or dictated), call logging, map navigation, payment-link generation, PTP capture, a local offline queue, idempotent sync and stale-update conflict rejection.

---

## Design reference

The UI translates the Positivus community landing page design language into a dense enterprise system:

| Token | Value |
| --- | --- |
| Primary accent | `#B9FF66` lime — used on one element per screen, never as a surface |
| Ink | `#191A23` |
| Surfaces | `#FBFBF7` stock, `#FFFFFF` card, `#F4F2EB` raised |
| Type | Space Grotesk (display and interface), JetBrains Mono (figures, IDs, meta) |
| Radii | 8–10 controls, 12–16 cards, 14–20 panels, nested (inner = outer − padding) |
| Buttons | Ink fill with white text, quiet outlined secondary, no pills |
| Tables | Mist headers, thin separators, tabular numerals |
| Risk semantics | Sage / amber / coral / ink |

Tokens and utilities live in `src/app/globals.css`; reusable primitives live in `src/components/ui`.

---

## Architecture at a glance

```
Browser
  ├─ Next.js App Router (RSC pages + client workspaces)
  ├─ Route handlers /api/* (server-side auth, RBAC, validation)
  ├─ Service layer (risk, allocation, payments, imports, sentiment, tasks)
  ├─ Prisma ORM
  └─ SQLite demo database (PostgreSQL-ready schema)
```

Key decisions, and why:

- **One deployable Next.js application.** The prompt permitted preserving a sound existing architecture; this repository was empty. A typed service layer plus route handlers keeps the domain logic testable without a second FastAPI deployment.
- **SQLite + Prisma for the demo.** Portable, zero-setup, relational and transactional. The schema uses portable types and is designed to move to PostgreSQL with a provider change and migration.
- **Own authentication, not fake auth.** bcrypt password hashing, HTTP-only signed JWT session cookie, expiry, logout, password reset, middleware protection and server-side permission checks on every mutation.
- **No external integrations are faked as live.** Payment and messaging providers are clearly labelled sandbox adapters. Webhook signatures, idempotency and lifecycle rules are real.

See [`ARCHITECTURE.md`](./ARCHITECTURE.md) for the domain model, invariants and request flows, [`SECURITY.md`](./SECURITY.md) for the threat model, and [`docs/DEMO.md`](./docs/DEMO.md) for the acceptance scenarios.

---

## The shared case invariant

Every loan account has **exactly one** `OverdueCase`:

- `LoanAccount.accountNumberHash` is unique (portfolio-scoped SHA-256 identity).
- `OverdueCase.loanAccountId` is unique.
- Re-importing the same account updates the existing account and case; it never creates a second case.
- Field and digital channels both read and write the same case, status history and audit trail.

The import preview explicitly labels each row `CREATE` or `UPDATE`, and the commit is transactional per row.

---

## Payments: trust boundaries

Lifecycle: `INITIATED → PENDING → GATEWAY_CONFIRMED → VERIFIED → BALANCE UPDATED`.

- A case is never marked paid before verification.
- Webhooks require an HMAC-SHA256 signature (`x-riq-signature`).
- `eventId`, `gatewayRef` and `idempotencyKey` are unique at the database.
- Amount mismatches create a reconciliation exception and do **not** change the balance.
- Verification issues a receipt, reconciles the transaction, fulfils an eligible PTP and writes audit events.
- Refunds restore the case balance, reopen a paid case and preserve the original receipt for audit.

The sandbox "Pay now" button uses the same signature verification and lifecycle code as the public webhook endpoint.

---

## Import format

Required columns (aliases are auto-mapped):

`account_number`, `borrower_name`, `phone`, `city`, `state`, `pincode`, `product`, `disbursed_amount`, `emi_amount`, `outstanding`, `overdue_amount`, `dpd`, `missed_emis`, `repayment_score`, `contactability`, `recovery_history`, `branch_code`

Optional: `email`, `language`, `opened_at`, `last_payment_at`.

Download a sample CSV from **Portfolio → Import portfolio → Sample CSV**. Limits: 2,000 rows per file.

---

## Testing

```bash
pnpm test        # 8 suites / 51 tests
pnpm test:e2e    # 5 Playwright scenarios (server reused)
```

Covered: risk scoring and explanations, channel routing, quiet hours, frequency caps, allocation, sentiment classification and aggregation, masking, role scoping, permission matrix, import header mapping, webhook signature integrity, one-case-per-account, unique identities, receipts, non-negative balances and audit immutability.

End-to-end: landing page, invalid login, executive dashboard → case file, agent scope + denied assignment, sandbox payment → verified case.

> The E2E payment test mutates demo data. Run `pnpm db:reset` afterwards for a pristine dataset.

A `scripts/screenshots.mjs` helper captures the main screens into `/tmp/riq-shots` for review while the dev server runs.

---

## Docker

```bash
docker compose up --build
```

The image runs `prisma db push`, seeds the database only when it is empty, installs audit triggers and starts the production server. The SQLite file is stored in a named volume (`/app/data`).

See `Dockerfile`, `docker-entrypoint.sh` and `docker-compose.yml`.

### Render

The repo includes a `render.yaml` Blueprint and a step-by-step guide in
[`docs/RENDER.md`](docs/RENDER.md). In short: **New → Blueprint → select this
repo**, apply, then open the generated URL. Secrets are generated by Render,
and the demo database seeds itself on first boot.

> Free Render instances are ephemeral: the SQLite database resets on every
> deploy or restart. Enable the commented-out disk in `render.yaml` on a paid
> instance if you need data to persist.

### Vercel

Vercel's serverless filesystem is ephemeral, so the SQLite file cannot be used
there. The app supports a hosted libSQL database (Turso) through the Prisma
adapter; set `TURSO_DATABASE_URL` + `TURSO_AUTH_TOKEN` to switch automatically.

See [`docs/VERCEL.md`](docs/VERCEL.md) for the full setup:
create a Turso database, run `pnpm turso:setup` once, then import the repo on
Vercel with the same secrets.

---

## Production checklist

This prototype is honest about what it does not include. Before a real deployment:

1. Move to PostgreSQL (or Supabase) and add Row Level Security if using Supabase. The Prisma schema is portable; regenerate migrations.
2. Replace the sandbox payment and messaging adapters with signed, idempotent provider integrations and secret rotation.
3. Add email delivery for password reset (the demo returns the reset link only in non-production).
4. Add object storage for authorised voice recordings and evidence; the demo stores transcripts only.
5. Add Redis/Celery (or a managed queue) for scheduled automation, retries and large imports. Automation currently runs on demand from the UI/API.
6. Add real-time updates (Supabase Realtime or SSE) for the operational feed; the demo refreshes on navigation/action.
7. Add a reverse proxy with HTTPS, HSTS, rate limiting and centralised logs.
8. Define retention and legal-hold policies; purge schedules are not automated in the demo.
9. Run accessibility, penetration and load testing against your actual deployment.
10. Replace the deterministic scoring baseline with a validated model only when sufficient labelled outcomes exist; keep explanations and versioning.

---

## Repository map

```
prisma/                 schema, deterministic demo seed
scripts/                India map generation, audit triggers
src/app/                marketing, auth, app modules, API routes
src/components/         design system, charts, map, 3D, workspaces
src/lib/                domain services (risk, payments, imports, RBAC, audit…)
src/data/               precomputed India SVG geography
tests/                  Vitest domain + integrity tests
tests/e2e/              Playwright smoke/workflow tests
docs/                   demo scenarios
```

---

## Licence / attribution

The landing page was redesigned using the **unslop** method by Damir Sokolovsky ([@heydamir](https://x.com/heydamir)), [github.com/heydamir/unslop](https://github.com/heydamir/unslop), licensed CC BY 4.0. The audit, direction and nine passes come from that skill; the implementation here is original.

The in-app design system keeps its original lime and ink palette and Space Grotesk type. India state geometry is derived from a public TopoJSON dataset and precomputed into SVG paths; it is used for demo visualisation only.

All application code in this repository is original work created for this prototype.
