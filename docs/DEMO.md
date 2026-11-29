# RecoverIQ — demonstration script

All data is synthetic. Sign in at `http://localhost:3000/login` with password **`Demo@1234`**.

| Role | Email |
| --- | --- |
| Executive | `executive@recoveriq.demo` |
| Level-1 Manager | `l1.manager@recoveriq.demo` |
| Level-2 Manager | `l2.manager@recoveriq.demo` |
| Field Agent | `agent@recoveriq.demo` |

---

## Scenario A — High-risk borrower, field recovery

1. Sign in as **Executive**.
2. Open **Risk intelligence**. The queue is sorted by score; critical cases show the dominant factor and a field route.
3. Open a critical case. The **Overview** tab shows the score, factor contributions, rule version and channel reason.
4. Use **More → Recalculate risk** to produce a new score with a fresh explanation (visible under **Risk → Score history**).
5. As **Level-2 Manager**, use **Assign** to allocate the case to a Mumbai agent. Workload and territory are shown.
6. Sign in as **Field Agent**. The case appears in the mobile worklist if assigned to Arjun Mehta.
7. Tap **Visit**, capture GPS, choose a result, add notes and check in. The visit appears on the case **Visits** tab with coordinates, accuracy and timestamps. **Log call** and **Navigate** are available on each worklist card.
8. Tap **Note**, dictate or type the borrower's statement. The original text is preserved and classified.
9. Tap **PTP** to record a promise. It appears on the case **PTP** tab and sets the case to `PTP_ACTIVE`.
10. Sign back in as the manager. The same case shows the visit, note, promise and audit events. There is no second case record.

---

## Scenario B — Digital self-cure and verified payment

1. As **Level-2 Manager**, open a lower-risk case routed to **Digital**.
2. **Payment link** → choose an amount → generate. Copy/open the `/pay/[token]` link.
3. On the public page, click **Pay ₹…**. The sandbox gateway posts a signed webhook; verification issues a receipt and reduces the shared case balance.
4. The case **Payments** tab shows the transaction as `VERIFIED` with a receipt number.
5. **Payments → Transactions** shows the same transaction; the dashboard “Recovery today” increases after refresh.
6. Click the pay button again: the API returns `alreadyVerified`; no duplicate balance change occurs.
7. Try a tampered webhook signature:
   ```bash
   curl -s -X POST http://localhost:3000/api/webhooks/payments \
     -H 'content-type: application/json' \
     -H 'x-riq-signature: sha256=deadbeef' \
     -d '{"eventId":"evt_x","type":"payment.confirmed","gatewayRef":"g","txnRef":"t","amount":1,"status":"SUCCESS"}'
   ```
   Expected: `INVALID_SIGNATURE`.
8. As a manager, use the refund action on a verified transaction. The balance is restored, the case reopens if it was paid, and the refund is audited.

---

## Scenario C — Broken promise escalation

1. As **Level-2 Manager**, open a case with an active PTP (or create one).
2. To simulate time passing, move the promise date into the past:
   ```bash
   sqlite3 prisma/recoveriq.db \
     "update promises_to_pay set promisedDate=(strftime('%s','now','-2 day')*1000) where id='<PTP_ID>';"
   ```
3. Click **Check broken promises** on the Payments page (or `POST /api/automation/run`).
4. Expected: promise → `BROKEN`; case → `ESCALATED`; follow-up task; manager notification; escalation; audit event. The response reports counts.

---

## Scenario D — Offline agent

1. Sign in as **Field Agent**.
2. Toggle the header control to **Offline**.
3. Record a visit (GPS still required) and a borrower note. They are stored in the local queue.
4. Toggle **Online** and press **Sync**.
5. Visits sync idempotently. Notes carry the case version; if the case changed on the server, the note is returned as a **conflict** and is not applied.
6. Press **Sync** again: no duplicate visits are created (unique idempotency key).

To test a conflict deliberately: capture a note offline, then update the same case from another browser/manager session, then sync.

---

## Scenario E — Role permissions

1. **Agent**: `/agent` shows only assigned cases. The case explorer API returns only assigned rows. `POST /api/cases/:id/assign` returns `403`.
2. **Level-2 Manager**: sees the Mumbai branch (about 44 cases). Cannot approve campaigns or manage scoring rules.
3. **Level-1 Manager**: sees the West region. Can approve campaigns and export compliance data.
4. **Executive**: sees the full portfolio and can manage scoring rules (permission declared; the demo exposes the matrix rather than a rule editor).
5. Attempt an unauthorised API call with an agent cookie:
   ```bash
   curl -s -b agent-cookies.txt -X POST \
     -H 'content-type: application/json' \
     -d '{"agentId":"x"}' \
     http://localhost:3000/api/cases/<caseId>/assign
   ```
   Expected: `403 FORBIDDEN`.

---

## Scenario F — Duplicate import

1. **Portfolio → Import portfolio** → download the sample CSV, or upload any mapped file.
2. Validate, then commit. New accounts produce cases.
3. Re-upload the same file. Validation labels every row `UPDATE`; the summary shows duplicates and zero new accounts.
4. Commit. Case count is unchanged; the existing case is updated and the change is audited.
5. Database guarantee:
   ```bash
   sqlite3 prisma/recoveriq.db \
     "select loanAccountId, count(*) c from overdue_cases group by loanAccountId having c > 1;"
   ```
   Expected: no rows.

---

## Scenario G — Digital campaign compliance

1. As **Level-2 Manager**, **Digital recovery → New campaign**. Choose a template, DPD range and risk audience.
2. Save as draft. Attempting to run before approval fails; L2 cannot approve.
3. Sign in as **Level-1 Manager** or **Executive** and approve.
4. As L2, **Run now**. The response reports sent, clicked and blocked-by-compliance counts. Consent, opt-out, quiet hours and the weekly cap are evaluated server-side.
5. Inspect **Message templates**, **Delivery status**, the message log and the audit trail. Sandbox delivery is explicitly labelled.

---

## Scenario H — Sentiment and voice capture

1. Open **Borrower sentiment**.
2. Review the India map. State colour shows negative share; markers show city sample size.
3. Notice the representative flag only for samples of 25+ observations; small samples carry a caveat.
4. Use **Capture a borrower statement**: choose a case and language (Hindi/Marathi/English), then dictate with the microphone or type.
5. Save. The original statement, language, source, rule-based label and confidence appear in the observation log and on the case **Notes** tab.
6. Confirm the notice: sentiment is a small risk input and never triggers collection action alone.

---

## Resetting the demo

```bash
# stop the dev server first
pnpm db:reset
pnpm db:triggers
pnpm dev
```

`db:reset` deletes `prisma/recoveriq.db`, recreates the schema, reseeds deterministic synthetic data and reinstalls the audit triggers.
