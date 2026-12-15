# Scan & Score scoring API (Cloudflare Python Worker)

`GET /api/scan/{ean}?lang=en|no|de|pl&goal=clean|satiety|lowcarb` returns the `ScanResult`
defined in `src/lib/scoring.ts`. The engine is a 1:1 port of that file, bugs included.

| Status | Meaning |
|---|---|
| 200 | `ScanResult` |
| 400 | invalid barcode |
| 404 | not in Open Food Facts |
| 429 | the shared Open Food Facts budget is used up (`Retry-After: 60`) |
| 502 | Open Food Facts unavailable and nothing cached |

## Deploy

Needs [uv](https://docs.astral.sh/uv/) and Node. Run from this folder.

```sh
npx wrangler login
npx wrangler d1 create scanandscore-cache    # copy database_id into wrangler.jsonc
npx wrangler d1 migrations apply DB --remote -c wrangler.jsonc
uv run pywrangler deploy -c wrangler.jsonc
```

Then add your contact address: `npx wrangler secret put OFF_CONTACT -c wrangler.jsonc`.

## Connect the app (Lovable)

1. Merge `python-worker` into `main`. Lovable builds from `main`, and the app needs the
   browser fallback in `src/lib/scan.ts` before it uses the API.
2. Add this line to the file `.env` in the project root (create the file if it is missing).
   `VITE_` values are public and go there, not under Secrets:

   ```
   VITE_SCAN_API_URL=https://scanandscore-api.<your-subdomain>.workers.dev
   ```

3. Press Publish in Lovable. The value is built into the app, so it needs a new publish.
`-c wrangler.jsonc` avoids a clash with the config a frontend build leaves in `../.wrangler`.

Local run: apply the migration with `--local`, then `uv run pywrangler dev -c wrangler.jsonc`.

## Cache

D1 keeps the raw Open Food Facts fields: found products for 30 days, unknown barcodes for
6 hours. If Open Food Facts fails or the budget is used up, an expired entry is served. Scores are computed on every
request. The `X-Cache` header says `hit`, `miss` or `stale`.

The same cached product, goal and language always give the same bytes. A product's score can
change when its data changes in Open Food Facts and the cache entry is refreshed.

## Open Food Facts limit

All Worker instances share a budget of 14 calls per minute (`OFF_PER_MINUTE`), counted in D1.
When the API answers 429 or 5xx, or cannot be reached, the app looks the product up from the
visitor's own browser and scores it with the identical TypeScript engine.
Add your e-mail as the secret `OFF_CONTACT`; it is sent in the `User-Agent` and stays out of git.

## Tests

```sh
uv run pytest                                                      # from worker/
bun worker/tools/parity_cases.ts 40000 1 | python3 worker/tools/parity_check.py   # from the root
```

`src/tables.py` is generated. After changing additives or `f_*`/`h_*` texts in TypeScript, run
`bun worker/tools/generate_tables.ts`. After changing `scoring.ts`, change `scoring.py` and run
the parity check.

`bun run lint` at the root also scans `worker/.venv*` if they exist; delete them before linting.

## Vercel

This is what runs in production: the Vercel project `scanandscore-api` (root directory
`worker`) at https://scanandscore-api.vercel.app. `app.py` is a FastAPI app
(`tool.vercel.entrypoint` in `pyproject.toml`). There is no D1 there, so the cache and the Open
Food Facts budget are per instance. The Cloudflare setup above is kept until the owner removes it.

| Route | |
|---|---|
| `GET /api/scan/{ean}?lang=&goal=` | what the app calls |
| `POST /score` | the same, with JSON `{"ean": "...", "lang": "no", "goal": "clean"}` |
| `GET /health` | `database` is `connected`, `not_configured` or `unreachable` |
| `POST /api/products` | a visitor adds a product that Open Food Facts does not have (below) |
| `GET /api/products/{ean}` | such a product in Open Food Facts shape, or 404 (the app asks this before Open Food Facts) |
| `GET /api/products/{ean}/image` | the front photo of such a product (JPEG) |

### Products added by visitors

When the app finds no product for a barcode it lets the visitor photograph the front and the
ingredient list. The browser reads both photos with a vision model (`src/lib/contribute.functions.ts`,
on Vercel's AI Gateway with the project's `AI_GATEWAY_API_KEY`; `PRODUCT_VISION_MODEL` overrides the
model), the visitor corrects the text, and the app sends this JSON to `POST /api/products`
(`Content-Type: text/plain`, so there is no CORS preflight):

```json
{"ean": "7038010000119", "lang": "no", "name": "…", "brand": "…", "ingredients": "…",
 "nutrients": {"kcal": 410, "sugar": 3.2, "carbs": 62, "salt": 1.1, "satFat": 1.4, "fiber": 7, "protein": 9},
 "image": "data:image/jpeg;base64,…"}
```

`contrib.py` checks everything (barcode check digit, lengths, number ranges, a real JPEG of at most
300 kB). A barcode is only accepted when neither this database nor Open Food Facts has it, and the
first submission wins. The product is stored in the table `contributed_products` in the shape of an
Open Food Facts product, and `fetch_raw` in `app.py` reads it before Open Food Facts, so the next scan
is scored like any other. The worker computes the score itself (goal `clean`, never taken from the
browser) and stores it with `status` `preliminary` and `source` `user-contributed`, or
`verified-family` when the body carries a valid `familyToken`: the family login in the app signs
one with `FAMILY_TOKEN_SECRET`, and the worker checks it with the same secret (set it in both
projects; without it nobody is verified). Scores are recomputed on every read, and `Product.contributed`
tells the app to show the "added by a user" badge. Answers: 201 added (with `score`), 409 `already_exists`, 422 a reason such as
`name_required`, 429 too many from one address (6 per ten minutes, counted in memory, never stored),
503 no database or Open Food Facts cannot be checked. Set `API_PUBLIC_ORIGIN` if the API is not served
from https://scanandscore-api.vercel.app: product images are linked from it. The Cloudflare Worker
does not have these routes.

## Database

Set `DATABASE_URL` (Neon Postgres, connected through Vercel Storage) to store every successful
scoring in the table `scans` (`schema.sql`, created on first use). Only the `ScanResult` is
stored, nothing about the caller. A missing or broken database never fails a scan.

## Pro for contributions

A browser makes a random device id (`ps:device-id`) and sends it with each product it adds. Nothing else
identifies the visitor. `GET /api/rewards/{deviceId}` returns the count, the tiers and when the free Pro ends.
`POST /api/rewards` (`{deviceId, tier}`, text/plain) claims a tier the device has reached: 5 products = 30 days,
15 = 90 days, 50 = 365 days. Each tier is paid once per device and the days add up. The browser keeps the
confirmed end date in `ps:pro-contrib`, and `useHasPro()` treats it like a Polar license or the family login.
There is no manual review yet: a product counts when it is saved (valid, and not already known).
