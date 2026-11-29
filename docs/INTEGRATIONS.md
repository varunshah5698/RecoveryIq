# External integrations

A filter over [public-apis/public-apis](https://github.com/public-apis/public-apis) for
RecoverIQ. The question is not "what is free?" but "what is safe for a lending and
recovery product?".

## Integrated

### India Post PIN code lookup (keyless)

- **Used for:** borrower sign-up. Entering a 6-digit PIN auto-fills the city and state,
  which reduces invalid addresses before a case ever reaches field collection.
- **How:** `GET /api/public/pincode/:pincode` is a server-side proxy for
  `https://api.postalpincode.in/pincode/:pincode`.
- **Safeguards:** 6-digit validation, 40 lookups/minute/IP, 4.5s timeout, one-day
  cache, and a manual fallback if the API is unavailable. No borrower identity is sent.
- **No key required.**

### India public holidays (keyless, integrated)

`src/data/india-holidays-2026.json` holds the central 2026 calendar sourced from the
India Calendar API. Policy:

- **Gazetted holidays pause digital campaign sends.** `runCampaign` refuses to start and
  reports the next working day.
- **Restricted holidays are advisory.** The digital page shows a notice, but sends are
  allowed.
- The campaign modal warns before scheduling on a gazetted holiday.
- Dates are matched in IST, so a UTC server cannot shift the holiday.

Update the JSON each year (or replace the helper with the keyless API at
`https://calendar-api-d7a8.onrender.com/v1/holidays?country=IN&year=YYYY&region=central`).

## Live messaging diagnostics

`pnpm messaging:check` validates the Resend and WhatsApp configuration without sending.
`pnpm messaging:check --send` sends one test email and/or one approved WhatsApp template.

Required environment values (no secrets in the repository):

- Resend: `RESEND_API_KEY`, `EMAIL_FROM` (verified domain), `EMAIL_TEST_TO`
- WhatsApp Cloud API: `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_TEST_TO`,
  `WHATSAPP_TEMPLATE_NAME`, `WHATSAPP_TEMPLATE_LANG`, optional
  `WHATSAPP_TEMPLATE_PARAMS` (comma-separated body parameters)

Campaign sends remain sandboxed until a sender domain is verified, a WhatsApp template
is approved, and borrower opt-in is recorded. Do not wire live sends into campaigns
before that.

## WhatsApp Cloud API

The Convex backend now has:

- `GET /api/webhooks/whatsapp` — Meta verification (deployed and verified).
- `POST /api/webhooks/whatsapp` — HMAC-SHA256 signature check, inbound message storage,
  delivery-status storage, and outbound status updates. Fails closed until
  `WHATSAPP_APP_SECRET` is set.
- `whatsapp.ingest`, `whatsapp.recordConsent`, `whatsapp.consentForBorrower`,
  `whatsapp.recentEvents`, `whatsapp.sendTestTemplate`.
- An executive-only **Test WhatsApp** button on the digital page. It sends one message
  to `WHATSAPP_TEST_TO` using the template from the deployment env. It never accepts an
  arbitrary recipient from the browser.

Convex environment variables:

```
WHATSAPP_TOKEN=
WHATSAPP_PHONE_NUMBER_ID=
WHATSAPP_BUSINESS_ACCOUNT_ID=
WHATSAPP_APP_SECRET=
WHATSAPP_VERIFY_TOKEN=
WHATSAPP_TEST_TO=
WHATSAPP_TEMPLATE_NAME=
WHATSAPP_TEMPLATE_LANG=
WHATSAPP_TEMPLATE_PARAMS=
```

Webhook callback URL for the Meta app:

`https://colorless-shrimp-292.convex.site/api/webhooks/whatsapp`

Configure it in Meta → WhatsApp → Configuration, subscribe to `messages`, and use the
same value as `WHATSAPP_VERIFY_TOKEN`.

Campaign sending remains sandboxed. Do not switch it to live until the sender is
approved, recipient opt-in is recorded through `whatsapp.recordConsent`, and a separate
authorization is given.

## Recommended next (no key required)

### Razorpay IFSC lookup

`https://ifsc.razorpay.com/:ifsc` is free and keyless. Worth adding when borrower bank
details are collected before disbursement, so invalid IFSC codes are caught at entry.
The current application model does not yet capture bank details.

## Deliberately not integrated

| Category | Public API example | Why not |
| --- | --- | --- |
| KYC / PAN / Aadhaar | None reliable | Regulated. Use a contracted provider (Karza, Signzy, etc.) with consent and audit. |
| Credit bureau | None | Requires CIBIL/Experian/Equifax membership. A free API cannot substitute. |
| Sanctions / PEP | Vett (keyless) | A free screen is not an authoritative AML control and creates false confidence. |
| SMS / WhatsApp / email | Most keyed providers | Live messaging needs a commercial provider, signature verification and DLT/consent handling. The app is intentionally a sandbox. |
| Payments | Razorpay (already integrated) | Repayments already use Razorpay test-mode orders and signature verification. |
| Currency / stocks / crypto | Exchangerate, Alpha Vantage, etc. | The book is INR-only. No product need. |
| Weather | Open-Meteo, etc. | Field visits could use it eventually, but it does not affect a recovery decision today. |
| IP geolocation | ipapi, IPstack | Not used for risk or access decisions; adds privacy surface for no benefit. |
| Geocoding | Geocode.xyz, Geoapify | Borrower addresses are sensitive; the app already stores visit coordinates. Do not ship home addresses to a public geocoder. |

## What would need you

- **KYC, bureau, bank verification, sanctions:** provider choice and production
  credentials/contracts. These are not "public API" integrations.
- **Public holidays:** confirm whether a holiday should **pause** digital sends or just
  show an advisory.
- **Bank/IFSC validation:** confirm where bank details will be collected (application,
  disbursement, or repayment setup).

The PIN integration needs nothing from you — it has no key and no PII transfer.
