# GatherDraw V2 — Holiday Edition + Secure Payments Architecture

**Prepared December 3, 2026.** The static site is safe to publish to GitHub Pages. The payment API in `api/` is locally tested but not deployed; its secrets and Cloudflare database are not available. **The public beta remains free for all group sizes** until a real server-side payment gate exists.

## What's new

- Shorter holiday homepage: keeps the Christmas tree and gift envelopes; minimizes the marketing sections and hides optional matching rules until needed.
- Clearly states: beta free for everyone; planned pricing **free up to 5 / $10 for 6–60** once enabled.
- Personal reveal links, CSV downloads, browser-sent SMS/email, plus WhatsApp/native sharing.
- Plain-language `/policies.html` explaining current limitations, privacy and draft refund handling. No false live-refund guarantees.
- `config.js` is intentionally set to `API_BASE_URL: ''` and `BETA_MODE:true` to keep the page free until the API is deployed.
- `billing.js` contains an HTTPS-only bridge to the future backend; no Stripe keys are ever exposed in the frontend.
- `api/` contains the Worker, SQLite D1 schema, tests, and a deploy guide.

## Tested

- `node --test api/test/worker.test.mjs`: matching, unpaid rejection, paid verification, cross-roster enforcement, repeat-draw consistency and analytics access control.
- Browser UI simulations at 390px, 768px and 1440px: zero horizontal overflow, no JS exceptions, working 4- and 6-person beta flows. Security/cryptographic tests run under Node; the browser snapshot harness uses a **stubbed encryption method** due to restricted navigation in the execution environment.
- Earlier V1 matching engine tests: 1200 randomized draws and encryption/tamper validation.

## Unfinished / launch blockers

1. Deploy Cloudflare Worker + D1 and securely enter Stripe test secret, organizer-pack secret, and admin reporting token.
2. Point `config.js` to the Worker and turn `BETA_MODE` off **for sandbox testing** only.
3. Test *new* group-bound Stripe checkout, redirect, validation and server draw in a publicly accessible end-to-end run. Previous $10 sandbox payment from a generic link did not unlock any group.
4. Configure and inspect aggregate visitor analytics; it does not run without the backend.
5. Verify Telnyx account and opt-in compliance if automated SMS is pursued. SMS and email buttons currently open the organizer's own apps; **no auto-delivery**.
6. Finalize customer-support contact, live refund terms and tax settings before accepting real payments.

For secure deployment instructions see [`api/README.md`](api/README.md).

## December 2026 security update (V2.1)

- `api/src/worker.mjs` now refuses Stripe live secret keys (`sk_live_`) so the test backend cannot accidentally collect real funds.
- Refunds, unpaid sessions, wrong Stripe products, altered rosters, incorrect event IDs, and expired organizer packs cannot unlock a new draw.
- Encrypted packs expire after 90 days, while a tiny **non-sensitive paid-event tombstone** is retained to prevent the old payment from creating new matches.
- `metrics.html` is a private token-protected reporting interface for counts of pageviews, draws, checkout attempts and invite copying. Counts are not unique visitors. Its token is not saved in local storage or in the URL.
- Frontend `config.js` allows `ANALYTICS_API_BASE_URL` to be set separately from paid checkout, so the app can gather anonymous aggregate metrics while `BETA_MODE` remains `true`.
- **The Worker and D1 database are still not deployed.** Analytics and paid unlock are not active; GitHub Pages remains the free beta until those steps are completed.

The backend is written for Cloudflare Workers + D1. There is currently no connected Cloudflare account administration tool in this chat; do not put Cloudflare or Stripe secrets into the GitHub repository, screenshots or this conversation. See `api/README.md` for the official Wrangler deployment workflow.