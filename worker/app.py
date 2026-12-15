"""Vercel entry point: the scoring API as a FastAPI app.

Same request logic as the Cloudflare Worker (src/service.py). Vercel has no D1, so the cache
and the Open Food Facts budget live in memory and apply per running instance only.
Scan results are stored in Postgres when DATABASE_URL is set (db.py).
Cloudflare does not load this file; its entry point is src/entry.py.
"""

import asyncio
import json
import os
import sys
import time
import urllib.error
import urllib.request
from collections import OrderedDict, deque
from pathlib import Path
from urllib.parse import quote, urlencode

from fastapi import FastAPI, Request, Response
from fastapi.responses import JSONResponse
from pydantic import BaseModel

# The modules in src/ import each other by bare name, as they do on Cloudflare.
sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.path.insert(0, str(Path(__file__).resolve().parent / "src"))

import contrib  # noqa: E402
import db  # noqa: E402
from off import extract_raw, product_url, to_product  # noqa: E402
from scoring import score_product  # noqa: E402
from service import RateLimited, UpstreamError, handle, load_raw  # noqa: E402

DEFAULT_USER_AGENT = "ScanAndScore/1.0 (https://scanandscore.com)"
TIMEOUT_SECONDS = 8
# Open Food Facts allows 15 product reads per minute per IP address. Stay just below.
PER_MINUTE = 14
CACHE_SIZE = 500


class MemoryStore:
    def __init__(self, per_minute=PER_MINUTE):
        self.per_minute = per_minute
        self.calls = deque()
        self.products = OrderedDict()

    async def reserve(self):
        now = time.monotonic()
        while self.calls and self.calls[0] <= now - 60:
            self.calls.popleft()
        if len(self.calls) >= self.per_minute:
            return False
        self.calls.append(now)
        return True

    async def get(self, ean):
        if ean not in self.products:
            return None
        raw, stored_at = self.products[ean]
        return raw, time.time() - stored_at

    async def put(self, ean, raw):
        self.products[ean] = (raw, time.time())
        self.products.move_to_end(ean)
        while len(self.products) > CACHE_SIZE:
            self.products.popitem(last=False)


class ContributedFirstStore(MemoryStore):
    """A barcode remembered as unknown is looked up in our own database again before it is
    trusted: another instance may have received the product since."""

    async def get(self, ean):
        cached = await super().get(ean)
        if cached is not None and cached[0] is None:
            found = await db.get_product(ean)
            if found is not None:
                await self.put(ean, found)
                return found, 0.0
        return cached


store = ContributedFirstStore()


def read_off(ean):
    # OFF_CONTACT is a secret, so the e-mail address stays out of the public repository.
    contact = os.environ.get("OFF_CONTACT")
    user_agent = f"ScanAndScore/1.0 ({contact})" if contact else DEFAULT_USER_AGENT
    request = urllib.request.Request(product_url(ean), headers={"User-Agent": user_agent})
    try:
        with urllib.request.urlopen(request, timeout=TIMEOUT_SECONDS) as response:
            return extract_raw(json.load(response))
    except urllib.error.HTTPError as error:
        if error.code == 404:
            return None
        if error.code == 429:
            raise RateLimited("Open Food Facts answered 429") from error
        raise UpstreamError(f"status {error.code}") from error
    except Exception as error:  # network error, timeout or a body that is not JSON
        raise UpstreamError(str(error)) from error


async def fetch_raw(ean):
    # Products that visitors added come first: Open Food Facts does not have them.
    contributed = await db.get_product(ean)
    if contributed is not None:
        return contributed
    return await asyncio.to_thread(read_off, ean)


app = FastAPI(title="Scan & Score scoring API", docs_url=None, redoc_url=None, openapi_url=None)

CORS = {"Access-Control-Allow-Origin": "*"}


class ScoreRequest(BaseModel):
    ean: str
    lang: str = "en"
    goal: str = "clean"


async def score(method: str, url: str, save: bool) -> Response:
    status, body, headers = await handle(method, url, store, fetch_raw)
    if save and status == 200:
        await db.save(body)
    return Response(content=body, status_code=status, headers=headers)


@app.api_route("/", methods=["GET", "HEAD"])
@app.api_route("/health", methods=["GET", "HEAD"])
async def health():
    return JSONResponse(
        {
            "status": "ok",
            "message": "Worker is running",
            "api": "/api/scan/{ean}?lang=&goal=",
            "database": await db.status(),
        },
        headers={**CORS, "Cache-Control": "no-store"},
    )


@app.post("/score")
async def post_score(wanted: ScoreRequest):
    query = urlencode({"lang": wanted.lang, "goal": wanted.goal})
    return await score("GET", f"/api/scan/{quote(wanted.ean, safe='')}?{query}", save=True)


@app.options("/score")
async def score_preflight():
    return Response(
        status_code=204,
        headers={
            **CORS,
            "Access-Control-Allow-Methods": "POST, OPTIONS",
            "Access-Control-Allow-Headers": "Content-Type",
        },
    )


PRODUCT_HEADERS = {**CORS, "Cache-Control": "no-store"}
SUBMIT_LIMIT = 6  # products per address per ten minutes; kept in memory only, never stored
SUBMIT_WINDOW = 600
submissions: dict = {}


def too_many_submissions(request: Request) -> bool:
    """Best effort per running instance. The address is only a dictionary key in memory."""
    forwarded = request.headers.get("x-forwarded-for", "")
    key = forwarded.split(",")[0].strip() or (request.client.host if request.client else "")
    now = time.monotonic()
    recent = [t for t in submissions.get(key, []) if t > now - SUBMIT_WINDOW]
    if len(submissions) > 5000:
        submissions.clear()
    if len(recent) >= SUBMIT_LIMIT:
        submissions[key] = recent
        return True
    submissions[key] = [*recent, now]
    return False


def product_error(status: int, message: str) -> JSONResponse:
    return JSONResponse({"error": message}, status_code=status, headers=PRODUCT_HEADERS)


@app.options("/api/products")
async def products_preflight():
    return Response(
        status_code=204,
        headers={
            **CORS,
            "Access-Control-Allow-Methods": "POST, OPTIONS",
            "Access-Control-Allow-Headers": "Content-Type",
        },
    )


@app.post("/api/products")
async def add_product(request: Request):
    """A visitor adds a product that Open Food Facts does not have. No login; the first one wins."""
    if not db.configured():
        return product_error(503, "database_not_configured")
    body = await request.body()
    if len(body) > contrib.MAX_BODY_BYTES:
        return product_error(413, "too_large")
    try:
        payload = json.loads(body)
        ean, lang, raw, image = contrib.clean(payload)
        family_token = payload.get("familyToken")
    except (ValueError, RecursionError) as invalid:
        # json.JSONDecodeError and contrib.Invalid are both ValueError.
        reason = str(invalid) if isinstance(invalid, contrib.Invalid) else "body_invalid"
        return product_error(422, reason)
    if too_many_submissions(request):
        return product_error(429, "rate_limited")
    # Never shadow a product that already exists, here or in Open Food Facts.
    try:
        existing, _ = await load_raw(ean, store, fetch_raw)
    except UpstreamError:
        return product_error(503, "cannot_check_barcode")
    if existing is not None:
        return product_error(409, "already_exists")
    source = "verified-family" if contrib.verify_family(family_token) else "user-contributed"
    # The score is computed here, never taken from the browser.
    score = score_product(to_product(ean, raw), "clean", lang)["score"]
    try:
        added = await db.add_product(ean, lang, raw, image, source, "preliminary", score)
    except Exception as error:  # noqa: BLE001
        print(f"saving a contributed product failed: {type(error).__name__}")
        return product_error(503, "save_failed")
    if not added:
        return product_error(409, "already_exists")
    await store.put(ean, await db.get_product(ean) or raw)
    return JSONResponse(
        {"ok": True, "ean": ean, "score": score, "source": source, "status": "preliminary"},
        status_code=201,
        headers=PRODUCT_HEADERS,
    )


@app.get("/api/products/{ean}")
async def product_raw(ean: str):
    """The product a visitor added, in Open Food Facts shape (the app reads it before Open Food Facts)."""
    raw = await db.get_product(ean) if ean.isdigit() and len(ean) in (8, 13) else None
    if raw is None:
        return product_error(404, "not_found")
    return JSONResponse(raw, headers={**CORS, "Cache-Control": "no-store"})


@app.get("/api/products/{ean}/image")
async def product_image(ean: str):
    data = await db.get_image(ean) if ean.isdigit() and len(ean) in (8, 13) else None
    if data is None:
        return product_error(404, "not_found")
    return Response(
        content=data,
        media_type="image/jpeg",
        headers={**CORS, "Cache-Control": "public, max-age=86400", "X-Content-Type-Options": "nosniff"},
    )


# Everything else, including GET /api/scan/{ean} (what the frontend calls), is answered by
# the same code as on Cloudflare.
@app.api_route("/{path:path}", methods=["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"])
async def scan(request: Request):
    url = request.url.path + "?" + request.url.query
    return await score(request.method, url, save=request.method == "GET")
