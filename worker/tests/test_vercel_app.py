import asyncio
import json

import app as vercel


def call(path, query=b"", method="GET"):
    sent = []

    async def receive():
        return {"type": "http.request", "body": b""}

    async def send(message):
        sent.append(message)

    scope = {"type": "http", "method": method, "path": path, "query_string": query}
    asyncio.run(vercel.app(scope, receive, send))
    return sent[0]["status"], sent[1]["body"]


def test_scores_a_product_and_caches_it(monkeypatch):
    calls = []

    def read_off(ean):
        calls.append(ean)
        return {"product_name": "Knekkebrod", "nova_group": 1}

    monkeypatch.setattr(vercel, "read_off", read_off)
    monkeypatch.setattr(vercel, "store", vercel.MemoryStore())
    for _ in range(2):
        status, body = call("/api/scan/5901234123457", b"lang=no&goal=clean")
        assert status == 200
        assert json.loads(body)["product"]["name"] == "Knekkebrod"
    assert calls == ["5901234123457"]


def test_keeps_within_the_budget(monkeypatch):
    monkeypatch.setattr(vercel, "read_off", lambda ean: None)
    monkeypatch.setattr(vercel, "store", vercel.MemoryStore(per_minute=0))
    assert call("/api/scan/5901234123457")[0] == 429


def test_root_answers():
    status, body = call("/")
    assert status == 200
    assert json.loads(body)["message"] == "Worker is running"


def test_unknown_path():
    assert call("/nothing")[0] == 404


def test_health():
    assert call("/health")[0] == 200
