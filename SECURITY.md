# RecoverIQ — Security model

This document describes what is implemented in the prototype and what must be added before handling real borrower data.

## 1. Authentication

- Passwords hashed with **bcrypt** (cost 10). No plaintext passwords are stored or logged.
- Sessions are **JWT (HS256)** stored in an **HTTP-only, SameSite=Lax** cookie; `Secure` is enabled in production.
- Session lifetime: 8 hours, or 30 days with “Remember me”.
- Every API request re-loads the user from the database and rejects inactive accounts, so role/branch changes take effect immediately.
- Logout clears the cookie and records an audit event.
- Failed logins are rate-limited per IP + email (8 attempts / 10 minutes) and audited when the account exists.
- Password reset tokens are 32 random bytes, stored only as SHA-256 hashes, expire in 30 minutes and are single-use.
- The demo exposes the reset link in the API response only when `NODE_ENV !== "production"`; production must send it by email.

Not included: SSO/SAML, MFA, device management, breached-password checks.

## 2. Authorisation

- Four roles: Agent, Level-2 Manager, Level-1 Manager, Executive.
- Permissions are declared in `src/lib/constants.ts` and checked **server-side** on every mutation (`assertPermission`).
- Record-level scope is enforced with `caseScope`:
  - agent → assigned cases only;
  - L2 → branch;
  - L1 → region;
  - executive → portfolio.
- Unauthorised API access returns `403` and is never satisfied by hiding a button. The Playwright suite verifies an agent cannot assign a case.
- Audit, compliance, campaign approval, payment verification, reconciliation, refunds and imports are restricted to appropriate roles.
- Manager overrides and exports are audited with actor and reason.

## 3. CSRF and request integrity

- Session cookies are `SameSite=Lax`.
- Mutation handlers call `assertSameOrigin()`, rejecting requests whose `Origin` host differs from the request host.
- JSON bodies are validated with Zod; unexpected fields are ignored and invalid types rejected.

Production hardening: add a per-session CSRF token or strict Fetch Metadata policy, and a Content-Security-Policy (not set in the demo because Next.js injects inline bootstrap scripts).

## 4. Data protection

- Account numbers are stored only as a masked display value plus a SHA-256 identity hash; raw account numbers are not persisted.
- Phone numbers are displayed masked (`+91 ••••• 3210`).
- The full phone value is encrypted at rest with **AES-256-GCM** using `DATA_ENCRYPTION_KEY` (or `AUTH_SECRET` fallback). The format is `enc:v2:iv:tag:ciphertext`.
- Emails are masked in case views.
- Exports contain masked identifiers and are permission-gated and audited.
- Demo data is entirely synthetic.

Production requirements: KMS-backed key management and rotation, field-level encryption strategy, database encryption at rest, secrets manager, backups with encryption.

## 5. Audit integrity

- `audit_events` captures unique event ID, actor, role, action, entity, case, previous/new values, source, correlation ID, IP and timestamp.
- SQLite triggers reject `UPDATE` and `DELETE` on the table, so application users cannot rewrite history.
- Audit export is itself audited.
- Schema pushes can rebuild tables and drop triggers; `pnpm db:triggers` (and `pnpm db:push`) reinstalls them. Production migrations must include the triggers.

## 6. Payment security

- Webhooks require `x-riq-signature: sha256=<HMAC>` over the raw body; comparison uses `timingSafeEqual`.
- Duplicate webhook `eventId` values return the stored result.
- `gatewayRef`, `txnRef` and `idempotencyKey` are unique in the database.
- A case balance changes only after amount and gateway reference verification.
- Amount mismatches are quarantined as reconciliation exceptions.
- Refunds require a manager permission and a reason; the receipt is retained.
- Sandbox payments are labelled and use the same verification path as the webhook endpoint.

Production requirements: real provider key rotation, replay windows, webhook IP allow-listing, settlement-file reconciliation, PCI scope review.

## 7. Contact compliance

- Consent and opt-out are checked before every digital send.
- Quiet hours (default 20:00–09:00 IST) and a weekly frequency cap are enforced server-side.
- Blocked sends are counted and surfaced, not silently dropped.
- Duplicate messages are prevented by campaign/case/template/provider reference handling.
- Sentiment and hardship signals never independently trigger coercive action.

## 8. Application headers

Configured in `next.config.ts`:

- `X-Frame-Options: DENY`
- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy: camera=(), microphone=(self), geolocation=(self)`

Production: add HSTS, CSP, COOP/COEP where appropriate, and a trusted reverse proxy.

## 9. Rate limiting and abuse

- Login: 8 attempts / 10 minutes per IP + email.
- Forgot password: 5 / 15 minutes per IP.
- Reset password: 10 / 15 minutes per IP.
- The limiter is in-memory and per process; production needs Redis or an edge limiter.

## 10. Known limitations

- No MFA/SSO, no device/session listing, no forced session invalidation after password reset.
- No CSRF token beyond SameSite + origin checks.
- No CSP in the demo.
- Voice recordings are not uploaded; only transcripts are stored.
- Audit triggers can be dropped by schema rebuilds unless reinstalled.
- SQLite has no row-level security; production must enforce tenancy at the database or service layer (or use Supabase RLS).
- Demo reset tokens are returned in API responses in development only.

## 11. Reporting

For this prototype, security questions can be directed to the project owner. Do not deploy with real borrower data until the production checklist in `README.md` is complete.
