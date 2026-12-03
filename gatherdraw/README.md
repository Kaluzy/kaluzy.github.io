# GatherDraw — Working Browser Beta

GatherDraw is a responsive static web app for gift exchanges. It can be hosted on GitHub Pages under `/gatherdraw/` with **no backend** and no API keys. It is a genuine functional drawing utility (not a wireframe) but **not** a commercial SaaS yet.

## Features now implemented

- Add 2–60 people, optional phone numbers and gift-hint notes.
- Event name, type, gift budget, date, and invitation note.
- Fair one-to-one assignment: no self matches, no duplicate recipients.
- Bidirectional exclusions for couples/households, optional prohibition on two-person reciprocal swaps.
- Cryptographically random selection and randomized constraint-aware backtracking, including impossible-case errors.
- One individually encrypted AES-GCM recipient link per giver. The unique AES key travels in the URL fragment, which is never sent to the GitHub Pages server as part of an HTTP request. **Whoever has a link—including the organizer—can reveal that assignment.** Links can be reopened/forwarded; they are not one-time-use.
- Organizer manually copies links or opens SMS and email composers. No bulk SMS or email sending.
- Local CSV organizer-pack download. Never post it publicly; it holds every recipient link.
- Accessible mobile-first interface, no sign-in and no participant database.

## Limitations and disclaimers

- The matching algorithm runs in the organizer's browser. The organizer could view the private links. We cannot honestly claim the organizer is unable to see matches without a different design/backend.
- If the organizer navigates away without downloading the CSV, links cannot be recovered because there is no server database or automatic storage.
- There is no payment processing, tracking, notifications, confirmation of link open, wishlist updating, automatic SMS, or organizer account.
- Only the recipient's hint **as written by the organizer** is included. Recipients cannot edit it after the draw.
- The app does not store phone numbers or names in a database; the organizer's browser and local CSV may contain them, and SMS/email apps handle shared messages.
- Anyone given a personal URL can see its match, so never post all links in a group chat.
- Event links are not revocable without a backend. If you redraw, previously distributed links will still work.
- HTTPS or localhost is needed for `crypto.subtle` and clipboard APIs; GitHub Pages provides HTTPS.

## Run locally

```sh
cd gatherdraw
python3 -m http.server 8080
# open http://localhost:8080/
```

## Potential paid product path (not implemented)

- Keep the basic matching free; differentiate with **trusted automated SMS invitations**, group confirmations, simple wishlists, a rescheduling flow, payment, and recurring office/community event tools.
- Paid SMS requires a private backend, provider credentials, compliant consent & opt-out handling, abuse protection, and per-message cost controls.
- Paid unlocks must be verified server-side; do not use a static browser-only paywall.
- Validate real demand through an organizer-focused pilot before setting a price.

## Test

`node tests/engine.test.js` and Playwright browser tests; see `tests/`.