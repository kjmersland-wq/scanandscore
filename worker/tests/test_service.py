import asyncio
import json

from service import FOUND_TTL, MISSING_TTL, UpstreamError, handle

EAN = "5901234123457"
RAW = {"product_name": "Brød", "nova_group": 3, "nutriments": {"sugars_100g": "2"}}


class Store:
    def __init__(self, entry=None, broken=False, budget=True):
        self.entry, self.broken, self.saved, self.budget = entry, broken, [], budget

    async def reserve(self):
        if self.broken:
            raise RuntimeError("D1 down")
        return self.budget

    async def get(self, ean):
        if self.broken:
            raise RuntimeError("D1 down")
        return self.entry

    async def put(self, ean, raw):
        if self.broken:
            raise RuntimeError("D1 down")
        self.saved.append(raw)


def call(store, upstream=RAW, path=f"/api/scan/{EAN}?lang=no&goal=lowcarb", method="GET"):
    calls = []

    async def fetch_raw(ean):
        calls.append(ean)
        if isinstance(upstream, Exception):
            raise upstream
        return upstream

    status, body, headers = asyncio.run(handle(method, "https://api.test" + path, store, fetch_raw))
    return status, json.loads(body) if body else None, headers, len(calls)


def test_miss_fetches_and_stores():
    store = Store()
    status, body, headers, calls = call(store)
    assert (status, calls, headers["X-Cache"], store.saved) == (200, 1, "miss", [RAW])
    assert list(body) == ["product", "goal", "lang", "score", "grade", "factors", "additives", "hidden", "partial"]
    assert (body["goal"], body["lang"], body["product"]["name"]) == ("lowcarb", "no", "Brød")


def test_fresh_entry_skips_open_food_facts():
    status, _, headers, calls = call(Store((RAW, 10)))
    assert (status, calls, headers["X-Cache"]) == (200, 0, "hit")


def test_expired_entry_is_refetched_or_served_stale():
    assert call(Store((RAW, FOUND_TTL + 1)))[3] == 1
    status, _, headers, _ = call(Store((RAW, FOUND_TTL + 1)), UpstreamError("429"))
    assert (status, headers["X-Cache"]) == (200, "stale")


def test_missing_product_is_404_and_cached_briefly():
    store = Store()
    assert call(store, None)[0] == 404
    assert store.saved == [None]
    assert call(Store((None, 10)))[::3] == (404, 0)
    assert call(Store((None, MISSING_TTL + 1)))[::3] == (200, 1)


def test_upstream_failure_without_cache_is_502():
    assert call(Store(), UpstreamError("timeout"))[0] == 502


def test_broken_database_never_calls_open_food_facts_unmetered():
    status, _, _, calls = call(Store(broken=True))
    assert (status, calls) == (429, 0)


def test_used_up_budget_serves_stale_data_or_429():
    status, _, headers, calls = call(Store((RAW, FOUND_TTL + 1), budget=False))
    assert (status, calls, headers["X-Cache"]) == (200, 0, "stale")
    status, body, headers, calls = call(Store(budget=False))
    assert (status, calls, headers["Retry-After"], body["error"]) == (429, 0, "60", "rate_limited")


def test_bad_requests():
    assert call(Store(), path="/api/scan/123")[0] == 400
    assert call(Store(), path="/other")[0] == 404
    assert call(Store(), method="POST")[0] == 405
    assert call(Store(), method="OPTIONS")[0] == 204


def test_unknown_lang_and_goal_fall_back():
    body = call(Store(), path=f"/api/scan/{EAN}?lang=xx&goal=yy")[1]
    assert (body["lang"], body["goal"]) == ("en", "clean")


def test_same_input_gives_identical_bytes():
    async def fetch_raw(ean):
        return RAW

    def once():
        return asyncio.run(handle("GET", f"https://api.test/api/scan/{EAN}", Store(), fetch_raw))[1]

    assert once() == once()


def test_the_ingredients_analysis_is_kept_for_the_vegan_and_vegetarian_filters():
    from off import FIELDS, to_product

    assert "ingredients_analysis_tags" in FIELDS.split(",")
    product = to_product("1", {"product_name": "x", "ingredients_analysis_tags": ["en:vegan", 3]})
    assert product["analysisTags"] == ["en:vegan"]
    assert to_product("1", {"product_name": "x"})["analysisTags"] == []


def test_products_index_lists_known_products(monkeypatch):
    import app as worker_app
    import db

    async def fake_index():
        return [{"ean": "7038010069307", "name": "Jarlsberg"}]

    monkeypatch.setattr(db, "get_products_index", fake_index)
    body = asyncio.run(worker_app.products_index()).body
    assert b"7038010069307" in body
