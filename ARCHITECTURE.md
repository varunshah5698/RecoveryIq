# RecoverIQ — Architecture

## 1. System shape

```
┌─────────────────────────────────────────────────────────────────┐
│ Browser                                                         │
│  Marketing / auth / app shell / agent PWA-style workspace       │
│  React Three Fiber + GSAP ScrollTrigger (landing, desktop only) │
└───────────────┬─────────────────────────────────────────────────┘
                │ HTTPS, HTTP-only session cookie
┌───────────────▼─────────────────────────────────────────────────┐
│ Next.js App Router                                              │
│  • Server Components read through the service layer             │
│  • Route handlers validate input, authenticate, authorise       │
│  • Middleware protects app routes and redirects sessions        │
└───────────────┬─────────────────────────────────────────────────┘
                │
┌───────────────▼─────────────────────────────────────────────────┐
│ Domain services (src/lib)                                       │
│  risk-engine · allocation · case-service · payments-service     │
│  digital-service · import-service · agent-service · tasks       │
│  compliance · sentiment-engine · rbac · audit · masking         │
└───────────────┬─────────────────────────────────────────────────┘
                │ Prisma
┌───────────────▼─────────────────────────────────────────────────┐
│ Relational database (SQLite demo; PostgreSQL-ready)             │
│  35 tables, foreign keys, unique constraints, indexes,          │
│  append-only audit triggers                                     │
└─────────────────────────────────────────────────────────────────┘
```

### Why one Next.js deployable instead of Next + FastAPI

The repository began empty, so there was no existing Python service to preserve. A separate FastAPI tier would duplicate authentication, validation and deployment without improving the prototype. Instead:

- domain logic lives in framework-agnostic TypeScript services under `src/lib`;
- route handlers are thin adapters (auth → validation → service → response);
- the same services are exercised directly by Vitest;
- the schema and service boundaries remain portable if a Python service is introduced later.

### Why SQLite instead of Supabase/PostgreSQL

The demo must run offline and without credentials. SQLite provides real transactions, foreign keys, unique constraints, indexes and triggers. The Prisma schema avoids SQLite-only constructs, so production migration is a provider change plus migrations. Supabase Auth/RLS is not used; authentication is implemented directly (bcrypt + signed JWT cookie + server-side RBAC), which is real authentication rather than a redirect stub.

### Background work

Automation (broken promises, reminders) runs through `POST /api/automation/run` and is invoked from the dashboard/payments UI. In production this maps to a Redis/Celery or managed queue; no fake worker process is shipped.

---

## 2. Domain model

### Identity and organisation

`users`, `branches`, `portfolios`, `password_reset_tokens`

- Users have one of four roles: `AGENT`, `L2_MANAGER`, `L1_MANAGER`, `EXECUTIVE`.
- Users may be linked to an `agents` row for field work.
- Branches belong to a region; portfolios are client-scoped books.

### Portfolio and the shared case

`borrowers`, `loan_accounts`, `overdue_cases`, `case_status_history`

**Invariants**

1. `loan_accounts.accountNumberHash` is unique — a portfolio-scoped SHA-256 of the normalised account number.
2. `overdue_cases.loanAccountId` is unique — exactly one case per account.
3. Cases store `version` for optimistic conflict detection during offline sync.
4. `currentOutstanding` is only changed by verified payments, refunds or an authoritative re-import.
5. Field and digital channels never fork a case; they write the same row.

### Risk

`risk_scores`, `risk_score_factors`, `scoring_rule_versions`

Every score stores the numeric result, category, natural-language explanation, rule version and timestamp. Each factor stores its weight, raw value, contribution in points and direction. Scores are append-only history; the case carries the latest value for fast queries.

### Field force

`agents`, `agent_territories`, `agent_assignments`, `visits`, `call_logs`

Assignments are historical: reassignment closes the previous assignment (`unassignedAt`) and creates a new row. Visits carry agent, case, GPS, accuracy, check-in/out, result, notes and a unique idempotency key.

### Digital and communication

`digital_campaigns`, `message_templates`, `outbound_messages`, `communication_preferences`

Campaigns move `DRAFT → SCHEDULED → RUNNING → COMPLETED`. Approval is a separate permission. Every send is evaluated against consent, opt-out, quiet hours and the weekly cap.

### Financial

`payment_transactions`, `payment_webhook_events`, `payment_receipts`, `reconciliation_records`, `promises_to_pay`

- Unique: `txnRef`, `gatewayRef`, `idempotencyKey`, webhook `eventId`, receipt number, reconciliation transaction.
- Lifecycle transitions are enforced in the service layer.
- Refunds restore the case balance and reopen paid cases.
- PTP statuses: `ACTIVE`, `FULFILLED`, `BROKEN`, `RESCHEDULED`, `CANCELLED`.

### Borrower voice

`borrower_notes`, `sentiment_records`

Notes preserve the original statement, language, source, author, confidence and optional audio reference. Sentiment rows are derived observations with reasons and timestamps. Notes have a unique `clientRef` for offline idempotency.

### Governance

`audit_events`, `import_jobs`, `import_errors`, `scheduled_tasks`, `notifications`, `escalations`, `disputes`

Audit events are append-only and protected by database triggers. Import jobs store the validated payload so commit is deterministic.

---

## 3. Request lifecycle

### Authenticated read

1. Middleware verifies the session cookie for protected routes.
2. Server component calls `requireUser()` and a service/query.
3. The service builds a Prisma `where` from `caseScope(user)`:
   - agent → `assignedAgentId = me`
   - L2 → `branchId = my branch`
   - L1 → `branch.region = my region`
   - executive → no case filter
4. RSC renders; client islands receive only serialisable props.

### Mutation

1. Origin check (CSRF defence) + `getApiUser()`.
2. Zod body validation.
3. Permission check (`assertPermission`) and record-level access check.
4. Service transaction: business update + status history + audit + notification.
5. JSON response; client refreshes server data.

---

## 4. Risk and routing

Deterministic weighted model (`rules-1.0.0`):

| Factor | Weight |
| --- | --- |
| DPD (capped at 120) | 30% |
| Overdue share of balance | 12% |
| Missed EMIs | 14% |
| Repayment history | 12% |
| PTP fulfilment | 10% |
| Contactability | 8% |
| Recovery history | 6% |
| Verified hardship signal | 8% |

Category thresholds: low < 35, medium < 55, high < 75, critical ≥ 75.

Channel routing:

- high/critical → field;
- low/medium with consent, no opt-out and contactability ≥ 60 → digital;
- otherwise → field.

Manager overrides set `channelOverridden`, which prevents later automatic recalculation from silently changing the route.

The hardship signal is derived from negative sentiment observations but is capped at 8 points and cannot independently trigger collection action.

---

## 5. Allocation

`rankAgentsForCase` scores candidates out of 100:

- direct PIN coverage 40, same city 22, same branch 12;
- workload headroom up to 25;
- rating up to 10 (plus 5 for critical cases);
- availability 8.

Full-capacity and on-leave agents are marked unavailable rather than hidden. Suggestions are advisory; managers confirm the assignment.

---

## 6. Imports

1. Browser parses CSV/XLSX with SheetJS and sends mapped rows.
2. Server validates required mapping, row types, ranges, branch codes, within-file duplicates and existing identity hashes.
3. A validated job stores normalised rows and error rows.
4. Commit processes each row in a transaction:
   - existing hash → update account/case, recalculate risk, no new case;
   - new hash → create borrower, account, case, risk score, channel, optional auto-allocation.
5. Import and case events are audited.

---

## 7. Payments

```
create link → INITIATED
sandbox/external gateway → PENDING
signed webhook → GATEWAY_CONFIRMED
verification → VERIFIED
verify transaction:
  receipt + reconciliation MATCHED + case balance −= amount
  + case PAID if balance ≤ 0
  + eligible ACTIVE PTP → FULFILLED
  + audit + manager notification
```

Signature: `HMAC-SHA256(rawBody, PAYMENT_WEBHOOK_SECRET)`, compared in constant time. Duplicate events return the stored result. Amount mismatches create an exception and never change the balance. Refunds restore the balance and preserve the receipt.

---

## 8. Offline agent sync

- Queue lives in `localStorage` keyed by user; each item has an idempotency key.
- Visits are idempotent at the database (`visits.idempotencyKey` unique).
- Notes carry the case version captured at write time. If the server version is newer, the note is rejected as a conflict rather than overwriting newer data.
- Sync is capped at 50 items and returns per-item status: `ok`, `duplicate`, `conflict`, `error`.

---

## 9. Sentiment

Rule-based classifier with explicit patterns in English, Hindi (Devanagari + transliteration) and Marathi. Each result stores the method label `rule-based-demo-v1`. Aggregation reports counts, shares, top reasons, sample size and a representative flag at n ≥ 25. The UI repeats the caveat; no small sample is presented as a state-wide truth.

---

## 10. Audit

Every sensitive action creates an `audit_events` row with actor, role, action, entity, case, previous/new values, source and correlation ID. SQLite triggers reject `UPDATE` and `DELETE`:

```sql
CREATE TRIGGER audit_events_no_update BEFORE UPDATE ON audit_events
BEGIN SELECT RAISE(ABORT, 'audit_events is append-only'); END;
```

`pnpm db:push` reinstalls the triggers. If a future migration rebuilds the table, run `pnpm db:triggers`.

---

## 11. Known boundaries

- No live provider integrations; sandbox only.
- No trained ML model; deterministic scoring plus stored outcomes.
- No Redis/Celery worker; automation is on demand.
- No real-time push; server data refreshes after actions/navigation.
- Voice audio is not persisted; transcripts are.
- Map is city/state aggregated, not parcel-level.
- No SSO/MFA in the demo.
- SQLite is single-node; production needs PostgreSQL and connection pooling.
