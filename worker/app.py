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

import db  # noqa: E402
from off import extract_raw, product_url  # noqa: E402
from service import RateLimited, UpstreamError, handle  # noqa: E402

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


store = MemoryStore()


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


# Everything else, including GET /api/scan/{ean} (what the frontend calls), is answered by
# the same code as on Cloudflare.
@app.api_route("/{path:path}", methods=["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"])
async def scan(request: Request):
    url = request.url.path + "?" + request.url.query
    return await score(request.method, url, save=request.method == "GET")
