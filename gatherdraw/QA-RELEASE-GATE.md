# GatherDraw — Sandbox Release Gate

Last assessed: 2026-12-04 (America/New_York)

**Current verdict: Sandbox QA largely passes; NOT ready for live commercial payment activation.**

## Verified passes

- The public `/gatherdraw/` site remains in free beta with no live payment checkout.
- The separate `/gatherdraw/sandbox/` frontend points to the Cloudflare sandbox Worker, displays sandbox warnings, and has `noindex,nofollow`.
- GitHub Actions `gatherdraw-qa.yml` validates frontend and Worker syntax, source safety contracts, the backend payment/draw mock suite, and publicly served sandbox/Worker health.
- Actual Chrome mobile-viewport checks passed: four-person draw, one primary share action, private link copy, separate reveal, tampered token rejection, no repeat shuffle within an open exchange, mobile card width, CSV organizer-pack restore, six-person checkout price gate, and canceled-checkout roster recovery.
- The paid-return browser **simulation** passed: six people restored after a mocked paid verification, six encrypted invitations produced, recipient uniqueness verified, query-string payment reference removed, and assignments preserved on reload via the mocked server.
- Cloudflare `/api/health` returned sandbox payment/analytics configured during live smoke QA.
- An earlier, independently observed event-bound Stripe test Checkout Session was recorded paid for the intended USD 10 test price and sandbox return URL. This **does not** prove the full paid-draw browser journey.

## Real hosted Stripe sandbox attempt (not a full pass)

A controlled six-person sandbox checkout was created at Stripe-hosted Checkout, with event-bound metadata and correct sandbox return URL. The headless browser encountered the hosted Link/email step without an accessible card-number field. Two new checkout sessions remained **open/unpaid**; no real payment or real invitation was sent. Do not interpret a Stripe UI automation limitation as a GatherDraw application failure or as a completed paid end-to-end test.

For protection against unplanned test transactions, the optional hosted-payment automation is now **manual dispatch only**, not triggered by ordinary GitHub pushes.

## Outstanding release gates

1. **Manual six-person paid flow:** Open sandbox on a normal personal browser; enter six fictional participants, perform one Stripe test-card checkout, confirm redirect, backend verification, six private links, and stable results after reload. Use a *test* card only; do not enter a real card.
2. **Real-device sharing:** Verify native Share, SMS compose, WhatsApp, email compose, link opening in private/incognito browsers, and the reveal screen on Android/iPhone as available. Never assume a compose action sent a message.
3. **Failure/recovery:** Cancel and retry checkout without losing roster; test network loss, incomplete/missing session, invalid/tampered links, roster modification, and CSV restore after browser restart.
4. **Production operations:** Support/refunds/privacy and tax decisions, operational monitoring, abuse/rate limiting, accessible contact policy, and verified live-mode security review. Do not connect a live Stripe key before those are complete.

## Boundaries

- Sandbox only. No real charges, mass messaging, actual gifts/recipients, or public billing activation.
- Each private link is a bearer secret: possessing it permits revelation. The organizer backup CSV contains every participant's link, so it must be protected.
- The organizer can open links and therefore potentially see all assignments. Never advertise that the organizer is technically prevented from doing so.
- Keep test-only data out of production marketing claims.

## Evidence

- [Successful extended sandbox Chrome QA](https://github.com/Kaluzy/kaluzy.github.io/actions/runs/47458935843)
- [Earlier mobile live E2E source/browser baseline](https://github.com/Kaluzy/kaluzy.github.io/actions/runs/47457890285)
- [Stripe hosted sandbox payment automation attempt, not fully completed](https://github.com/Kaluzy/kaluzy.github.io/actions/runs/47458674413)
