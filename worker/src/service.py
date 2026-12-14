"""The request logic, free of Cloudflare imports so that it can be tested with plain Python.

`store` has async get(ean) -> (raw | None, age_in_seconds) | None, async put(ean, raw) and
async reserve() -> bool, which takes one slot of the shared Open Food Facts budget.
`fetch_raw(ean)` is async, returns the raw product or None, and raises UpstreamError.
"""

import json
from urllib.parse import parse_qs, urlsplit

from ean import normalize_ean
from off import to_product
from scoring import LANGS, parse_goal, score_product

FOUND_TTL = 30 * 24 * 3600
MISSING_TTL = 6 * 3600  # shorter: a new product should show up soon after someone adds it
RETRY_AFTER = 60


class UpstreamError(Exception):
    pass


class RateLimited(UpstreamError):
    """The Open Food Facts budget for this minute is used up, or it answered 429."""


def dumps(value) -> bytes:
    text = json.dumps(value, ensure_ascii=False, separators=(",", ":"), allow_nan=False)
    # A lone surrogate from the database becomes a \udxxx escape, as JSON.stringify writes it.
    return text.encode("utf-8", "backslashreplace")


async def load_raw(ean, store, fetch_raw):
    """Returns (raw product or None, "hit" | "miss" | "stale"). The cache is never required."""
    try:
        cached = await store.get(ean)
    except Exception as error:  # noqa: BLE001 - a broken cache must not break the scan
        print(f"cache read failed: {error}")
        cached = None
    if cached is not None:
        raw, age = cached
        if age < (MISSING_TTL if raw is None else FOUND_TTL):
            return raw, "hit"
    try:
        try:
            allowed = await store.reserve()
        except Exception as error:  # noqa: BLE001 - without a counter, do not risk a ban
            print(f"budget check failed: {error}")
            allowed = False
        if not allowed:
            raise RateLimited("local budget used up")
        raw = await fetch_raw(ean)
    except UpstreamError:
        if cached is not None:
            return cached[0], "stale"
        raise
    try:
        await store.put(ean, raw)
    except Exception as error:  # noqa: BLE001
        print(f"cache write failed: {error}")
    return raw, "miss"


async def handle(method: str, url: str, store, fetch_raw):
    """Returns (status, body bytes, headers)."""
    headers = {
        "Content-Type": "application/json; charset=utf-8",
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Expose-Headers": "X-Cache, Retry-After",
        "Cache-Control": "no-store",
    }

    def error(status, message):
        return status, dumps({"error": message}), headers

    if method == "OPTIONS":
        headers["Access-Control-Allow-Methods"] = "GET, OPTIONS"
        headers["Access-Control-Allow-Headers"] = "Content-Type"
        return 204, b"", headers

    parts = urlsplit(url)
    segments = parts.path.strip("/").split("/")
    if len(segments) != 3 or segments[:2] != ["api", "scan"]:
        return error(404, "not_found")
    if method != "GET":
        return error(405, "method_not_allowed")
    ean = normalize_ean(segments[2])
    if ean is None:
        return error(400, "invalid_ean")

    query = parse_qs(parts.query)
    lang = query.get("lang", [""])[0]
    lang = lang if lang in LANGS else "en"
    goal = parse_goal(query.get("goal", [""])[0])

    try:
        raw, cache_state = await load_raw(ean, store, fetch_raw)
    except RateLimited as limited:
        print(f"rate limited: {limited}")
        headers["Retry-After"] = str(RETRY_AFTER)
        return error(429, "rate_limited")
    except UpstreamError as upstream:
        print(f"Open Food Facts failed: {upstream}")
        return error(502, "upstream_unavailable")
    headers["X-Cache"] = cache_state
    if raw is None:
        return error(404, "product_not_found")
    headers["Cache-Control"] = "public, max-age=300"
    return 200, dumps(score_product(to_product(ean, raw), goal, lang)), headers
