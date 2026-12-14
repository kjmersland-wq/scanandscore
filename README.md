# scanandscore

Implement exactly the screenshot and nothing else

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://scanandscore.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/bef69426-6e5c-4768-84c7-ea58b4cf7686).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```

## Shared scan database (owner's Cloudflare service)

The app can feed a shared product database that runs outside this project:

- `VITE_SCAN_API_URL` set: the app calls `GET {url}/api/scan/{ean}?lang=&goal=` for every scan and expects a `ScanResult` (see `src/lib/scoring.ts`). The service saves what it wants from each call.
- `VITE_SCAN_COLLECT_URL` set (and `VITE_SCAN_API_URL` not set): the in-app engine scores the product and the browser sends `POST {url}/api/scans` with a JSON body `{ "scannedAt": "<ISO time>", "result": <ScanResult> }`, sent as `Content-Type: text/plain`. The service must answer with `Access-Control-Allow-Origin` for the site's origin. The call is best effort; failures are ignored.

Neither call carries anything about the visitor. With neither variable set, nothing is sent.

## Hosting (Vercel)

The app is a Vercel project with the repository root as Root Directory. No extra build settings
are needed. `worker/` is a separate Vercel project with Root Directory `worker`.

## Pro payments (Polar) and email (Resend)

Set these on the server. Nothing is for sale and nothing is locked until the three first are set.

| Variable | Value |
|---|---|
| `POLAR_ACCESS_TOKEN` | Organization token (secret). Scopes: `checkouts:read`, `checkouts:write`, `benefits:read`, `license_keys:read` |
| `POLAR_ORGANIZATION_ID` | Organization ID |
| `POLAR_PRODUCT_ID` | The yearly €11 product, with a License Keys benefit |
| `POLAR_SERVER` | `sandbox` for testing; leave out for real sales |
| `POLAR_WEBHOOK_SECRET` | Secret of the webhook (secret) |
| `RESEND_API_KEY` | Resend key (secret) |
| `RESEND_FROM` | Verified sender, e.g. `Scan & Score <hei@scanandscore.com>` |
| `RESEND_REPLY_TO` | Optional: an inbox that is read |
| `ALERT_EMAIL` | Optional: where to report a paid order that got no welcome mail |

The buy button opens the Polar checkout link in `src/lib/pricing.ts`. In Polar, the link's success
address is `https://www.scanandscore.com/?pro=success&checkout_id={CHECKOUT_ID}`.

Webhook in Polar (use `www`; the bare domain redirects and Polar does not follow): `https://www.scanandscore.com/api/polar/webhook`, format Raw, event `order.paid`.
