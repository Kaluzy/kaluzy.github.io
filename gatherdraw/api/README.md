# GatherDraw — Secure Paid Draw Backend (Sandbox)

This is working **server-side code and local automated tests** for a one-time $10 gift-exchange organizer pass. It is **not deployed** until a Cloudflare Worker, a D1 database, and Stripe sandbox secrets are configured. The public GitHub Pages app intentionally stays free until that happens. **This version rejects any Stripe `sk_live_` key; sandbox-only mode is enforced server-side.**

## Why this backend exists

Static GitHub Pages JavaScript cannot securely validate a Stripe payment or enforce the paid draw. This Worker:

1. Receives a random `eventId`, a roster hash and participant count (6–60), without sending names to Stripe.
2. Creates a Stripe-hosted, event-specific Checkout Session for `STRIPE_PRICE_ID` (the test price).
3. Redirects back to the static site with a Checkout Session ID.
4. Verifies the session by calling Stripe server-to-server, confirming exact price, $10 USD, paid status, event ID, roster hash, charge status, and sandbox/live environment.
5. Makes a fair matching draw on the server, respecting exclusions and optional no-swaps.
6. Encrypts each match into a participant-specific token compatible with the app's reveal screen.
7. Encrypts and saves the organizer pack in D1; retries return **the original draw**, not a new shuffle.
8. Counts aggregate pageview, draw and checkout events in D1 (no IP or phone numbers stored in the analytics table).

No automatic emails or SMS are sent. User names and gift hints are processed by the paid Worker and stored in an encrypted pack for at most **90 days**; the free browser beta keeps names and phones in the browser. Stripe processes payment information.

## Configuration requirements

You need a Cloudflare account. In this folder:

```bash
npm install --save-dev wrangler
npx wrangler login
npx wrangler d1 create gatherdraw-sandbox
```

Copy the newly returned database ID into `wrangler.jsonc`, replacing `REPLACE_WITH_YOUR_D1_DATABASE_ID`. Then:

```bash
npx wrangler d1 execute gatherdraw-sandbox --remote --file=./schema/schema.sql
npx wrangler secret put STRIPE_SECRET_KEY
```

For **Kaluzy Test**, use only the **Stripe sandbox `sk_test_...` secret key**. Never put it in the GitHub repository, frontend `config.js`, ChatGPT chat, or README.

For `PACK_KEY`, generate a fresh base64-encoded 32-byte key (save it somewhere secure; losing it prevents recovering stored packs):

```bash
openssl rand -base64 32
npx wrangler secret put PACK_KEY
```

For a private analytics report token, create a separate random string:

```bash
openssl rand -hex 32
npx wrangler secret put ADMIN_METRICS_TOKEN
```

Run `npx wrangler deploy` and note your secure Worker endpoint, e.g. `https://gatherdraw-payments-sandbox.<your-subdomain>.workers.dev`. `GET <endpoint>/api/health` must report `healthy: true`, `sandbox: true`, and `paymentConfigured: true`.

## Connect to the website only after backend deployment

In GitHub Pages `gatherdraw/config.js`, change:

```js
API_BASE_URL: 'https://gatherdraw-payments-sandbox.<your-subdomain>.workers.dev',
BETA_MODE: false,
```

Verify it against a **new event-specific** checkout; the generic $10 sandbox payment link used earlier isn't bound to an event ID and cannot unlock a group. Don't change `BETA_MODE` to `false` before the secure API is deployed and tested.

## How to test

`node --test api/test/worker.test.mjs` from the project root (or `node --test test/worker.test.mjs` from this directory). Mocked tests verify paid vs unpaid, cross-event rejection, idempotent draw, restrictions and aggregate analytics.

Then use a *new* 6-person test event at the live URL. Stripe's **test card** `4242 4242 4242 4242` with any future expiration/CVC should complete a sandbox checkout. Confirm no real money moves, then check that six encrypted invite links appear. Repeat the draw; results should stay identical. Test failed payment, canceled checkout, altered roster, 5-person free flow, mobile and WhatsApp share buttons.

## Analytics (not live until deployed)

`POST /api/analytics` counts only a short whitelisted event name and source label, not names, phones, IP addresses, referrer URLs or unique visitors. To read counts:

```bash
curl -H 'Authorization: Bearer <your ADMIN_METRICS_TOKEN>' 'https://<your-worker-domain>/api/metrics'
```

While the free beta is running, aggregate tracking can be activated independently of paid checkout by setting `ANALYTICS_API_BASE_URL` in frontend `config.js` to the deployed Worker URL and leaving `BETA_MODE: true`. Pageviews are **not unique visitors**. You cannot claim a named person visited without consent and appropriate identification.

## Before real payments

Replace the sandbox price and secret with live versions *only after* tax registration, privacy/refund policy and support contact are finalized, receipt/dispute handling is established, rate limits/abuse defenses are reviewed, and an end-to-end live-mode QA is completed. Do not reuse a sandbox payment as evidence of production authorization. This backend requires deployment and operational monitoring; it is not a commercial launch on its own.

## Sandbox-only safety controls

The Worker rejects `sk_live_` credentials; production rollout requires a **separate reviewed release**. Encrypted assignment packs are purged to an `EXPIRED` tombstone after 90 days, preventing a successful old payment from authorizing a new random draw. Do not call the server production-ready without rate limiting, abuse defenses, terms, verified support channel, tax review and recovery flow.