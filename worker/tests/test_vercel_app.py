import asyncio
import json

import pytest
from fastapi.testclient import TestClient

import app as vercel
import db

client = TestClient(vercel.app)


@pytest.fixture(autouse=True)
def fresh(monkeypatch):
    monkeypatch.delenv("DATABASE_URL", raising=False)
    monkeypatch.setattr(vercel, "store", vercel.MemoryStore())
    monkeypatch.setattr(
        vercel, "read_off", lambda ean: {"product_name": "Knekkebrod", "nova_group": 1}
    )


@pytest.fixture
def saved(monkeypatch):
    rows = []
    monkeypatch.setenv("DATABASE_URL", "postgresql://unused")
    monkeypatch.setattr(db, "insert", lambda body: rows.append(json.loads(body)))
    return rows


def test_get_and_post_give_the_same_result_and_save_it(saved):
    got = client.get("/api/scan/5901234123457?lang=no&goal=clean")
    posted = client.post("/score", json={"ean": "5901234123457", "lang": "no", "goal": "clean"})
    assert got.status_code == posted.status_code == 200
    assert got.content == posted.content
    assert got.headers["access-control-allow-origin"] == "*"
    assert [row["product"]["name"] for row in saved] == ["Knekkebrod", "Knekkebrod"]


def test_failed_scans_and_head_are_not_saved(saved, monkeypatch):
    client.head("/api/scan/5901234123457")
    assert client.post("/score", json={"ean": "123"}).status_code == 400
    assert client.post("/score", json={"ean": "../health"}).status_code in (400, 404)
    assert client.post("/score", json={}).status_code == 422
    monkeypatch.setattr(vercel, "read_off", lambda ean: None)
    assert client.get("/api/scan/4006381333931").status_code == 404
    assert saved == []


def test_a_broken_database_does_not_break_scoring(monkeypatch):
    monkeypatch.setenv("DATABASE_URL", "postgresql://nobody@127.0.0.1:1/none")
    assert client.get("/api/scan/5901234123457").status_code == 200
    assert client.get("/health").json()["database"] == "unreachable"


def test_keeps_within_the_budget(monkeypatch):
    monkeypatch.setattr(vercel, "store", vercel.MemoryStore(per_minute=0))
    assert client.get("/api/scan/5901234123457").status_code == 429


def test_health_and_root():
    for path in ("/", "/health"):
        body = client.get(path).json()
        assert body["status"] == "ok"
        assert body["database"] == "not_configured"


def test_unknown_path_and_preflight():
    assert client.get("/nothing").status_code == 404
    assert client.options("/api/scan/5901234123457").status_code == 204
    assert "POST" in client.options("/score").headers["access-control-allow-methods"]


def test_open_food_facts_products_are_shared_through_the_database(monkeypatch):
    shared, asked = {}, []

    async def get(ean):
        return (shared[ean], 10.0) if ean in shared else None

    async def put(ean, raw):
        shared[ean] = raw

    def off(ean):
        asked.append(ean)
        return {"product_name": "Havregryn", "code": ean}

    monkeypatch.setattr(vercel.db, "get_off_cache", get)
    monkeypatch.setattr(vercel.db, "put_off_cache", put)
    monkeypatch.setattr(vercel, "read_off", off)
    first = asyncio.run(vercel.fetch_raw("7038010000119"))
    second = asyncio.run(vercel.fetch_raw("7038010000119"))
    assert first == second and asked == ["7038010000119"]


def test_an_old_copy_is_used_when_open_food_facts_is_down(monkeypatch):
    old = {"product_name": "Gammel", "code": "1"}

    async def get(ean):
        return old, vercel.CACHE_FRESH_SECONDS + 1

    def down(ean):
        raise vercel.UpstreamError("down")

    monkeypatch.setattr(vercel.db, "get_off_cache", get)
    monkeypatch.setattr(vercel, "read_off", down)
    assert asyncio.run(vercel.fetch_raw("1")) == old
