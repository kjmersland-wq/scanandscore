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
