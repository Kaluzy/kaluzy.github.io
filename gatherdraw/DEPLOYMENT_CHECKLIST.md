# GatherDraw — Secure backend and analytics activation checklist

**Status:** GitHub Pages free beta live; Cloudflare Worker and D1 not deployed. **All payments remain sandbox-only.**

## Stage A — Analytics first (no checkout required)

1. Log into your own Cloudflare account. Free Workers + D1 can support a small pilot, within Cloudflare's current usage limits.
2. From `gatherdraw/api`, install Wrangler: `npm install --save-dev wrangler` and authenticate with `npx wrangler login`.
3. Create database with `npx wrangler d1 create gatherdraw-sandbox`; replace the placeholder `database_id` in `api/wrangler.jsonc`.
4. Initialize the remote database: `npx wrangler d1 execute gatherdraw-sandbox --remote --file=./schema/schema.sql`.
5. Generate a long random metrics token; use `npx wrangler secret put ADMIN_METRICS_TOKEN`. **Do not paste the token into ChatGPT or commit it to GitHub.**
6. Deploy with `npx wrangler deploy` and check `/api/health`. It should show `healthy: true`, `analyticsConfigured: true`, and `paymentConfigured: false` if Stripe secrets aren't installed.
7. Add the Worker HTTPS URL to `GatherDrawSettings.ANALYTICS_API_BASE_URL` in the public `gatherdraw/config.js`; leave `BETA_MODE: true` and `API_BASE_URL: ''`. This starts aggregate pageview and draw counting without charging users.
8. Go to `https://kaluzy.github.io/gatherdraw/metrics.html`. Enter the Worker URL and private token. View the counts. The token is **not saved** by the browser. The metrics represent pageviews rather than distinct people.

## Stage B — Stripe sandbox only (after Stage A)

1. In Cloudflare, set `STRIPE_SECRET_KEY` with `npx wrangler secret put STRIPE_SECRET_KEY`. It **must begin with `sk_test_`**; the code refuses live keys.
2. Set a new 32-byte encryption secret using `openssl rand -base64 32` and `npx wrangler secret put PACK_KEY`. Keep it securely; losing it makes existing organizer packs unrecoverable.
3. Confirm `STRIPE_PRICE_ID` is the **Kaluzy Test** price from `wrangler.jsonc`, and the configured `APP_URL` is `https://kaluzy.github.io/gatherdraw/`.
4. Redeploy, check `/api/health` shows `sandbox: true` and `paymentConfigured: true`.
5. Test a fresh six-person group through the **event-specific** checkout. Use Stripe test card `4242 4242 4242 4242`, a future expiry and any CVC. After redirect, verify exactly six unique private links appear and no self-matches.
6. Check canceled/unpaid checkouts, changed lists after payment, repeat draw (same assignments), a refunded test payment, mobile and manual sharing.
7. Only after successful end-to-end tests, set `API_BASE_URL` to the Worker URL and `BETA_MODE: false`. **Leave Stripe in test mode.**

## Stage C — Production review (do not do automatically)

Before live payments, finalize real support contact, terms/refund policy and privacy retention, tax review, consent and transactional SMS practices, abuse/rate limiting, payment recovery and verified customer delivery. Live Stripe keys are intentionally unsupported by this sandbox Worker.

**Current limitation:** No Cloudflare account is connected to ChatGPT, so these steps cannot be completed automatically here. Do not give personal API secrets to chat. Use Cloudflare's authenticated dashboard/CLI on your own device. Official references: https://developers.cloudflare.com/d1/wrangler-commands/ and https://developers.cloudflare.com/workers/configuration/secrets/.