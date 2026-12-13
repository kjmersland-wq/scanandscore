"""Cloudflare Worker entry point: D1 cache and the Open Food Facts call."""

import json

from js import AbortSignal
from workers import Response, WorkerEntrypoint, fetch

from off import extract_raw, product_url
from service import UpstreamError, handle

DEFAULT_USER_AGENT = "ScanAndScore/1.0 (https://scanandscore.com)"
TIMEOUT_MS = 8000


class D1Store:
    def __init__(self, db):
        self.db = db

    async def get(self, ean):
        result = await (
            self.db.prepare(
                "SELECT body, unixepoch() - fetched_at AS age FROM product_cache WHERE ean = ?1"
            )
            .bind(ean)
            .all()
        )
        rows = result.results
        rows = rows.to_py() if hasattr(rows, "to_py") else rows
        if not rows:
            return None
        return json.loads(rows[0]["body"]), rows[0]["age"]

    async def put(self, ean, raw):
        # "Not found" is stored as the JSON text "null".
        await (
            self.db.prepare(
                "INSERT INTO product_cache (ean, body, fetched_at) VALUES (?1, ?2, unixepoch()) "
                "ON CONFLICT(ean) DO UPDATE SET body = excluded.body, fetched_at = excluded.fetched_at"
            )
            .bind(ean, json.dumps(raw))
            .run()
        )


class Default(WorkerEntrypoint):
    async def fetch(self, request):
        user_agent = getattr(self.env, "OFF_USER_AGENT", None) or DEFAULT_USER_AGENT

        async def fetch_raw(ean):
            try:
                response = await fetch(
                    product_url(ean),
                    headers={"User-Agent": str(user_agent)},
                    signal=AbortSignal.timeout(TIMEOUT_MS),
                )
                if response.status == 404:
                    return None
                if response.status != 200:
                    raise UpstreamError(f"status {response.status}")
                return extract_raw(json.loads(await response.text()))
            except UpstreamError:
                raise
            except Exception as error:  # network error, timeout or a body that is not JSON
                raise UpstreamError(str(error)) from error

        status, body, headers = await handle(
            str(request.method), str(request.url), D1Store(self.env.DB), fetch_raw
        )
        return Response(None if status == 204 else body.decode("utf-8"), status=status, headers=headers)
