"""entry.py against real SQL (SQLite runs D1's dialect). The Workers modules are stand-ins."""

import asyncio
import json
import sqlite3
import sys
import types
from pathlib import Path

MIGRATION = Path(__file__).resolve().parents[1] / "migrations" / "0001_product_cache.sql"


class Statement:
    def __init__(self, db, sql, args=()):
        self.db, self.sql, self.args = db, sql, args

    def bind(self, *args):
        return Statement(self.db, self.sql, args)

    async def all(self):
        rows = [dict(row) for row in self.db.execute(self.sql, self.args)]
        return types.SimpleNamespace(results=rows)

    run = all


class Database:
    def __init__(self):
        self.db = sqlite3.connect(":memory:")
        self.db.row_factory = sqlite3.Row
        self.db.executescript(MIGRATION.read_text())

    def prepare(self, sql):
        return Statement(self.db, sql)


class FakeResponse:
    def __init__(self, body=None, status=200, headers=None):
        self.body, self.status, self.headers = body, status, headers

    async def text(self):
        return self.body


def test_worker_fetches_once_then_reads_d1(monkeypatch):
    calls = []

    async def fake_fetch(url, **options):
        calls.append((url, options["headers"]["User-Agent"]))
        return FakeResponse(json.dumps({"status": 1, "product": {"product_name": "Brød"}}))

    workers = types.ModuleType("workers")
    workers.Response, workers.fetch, workers.WorkerEntrypoint = FakeResponse, fake_fetch, object
    js = types.ModuleType("js")
    js.AbortSignal = types.SimpleNamespace(timeout=lambda ms: None)
    monkeypatch.setitem(sys.modules, "workers", workers)
    monkeypatch.setitem(sys.modules, "js", js)
    monkeypatch.delitem(sys.modules, "entry", raising=False)
    import entry

    worker = entry.Default()
    worker.env = types.SimpleNamespace(DB=Database())
    request = types.SimpleNamespace(method="GET", url="https://api.test/api/scan/5901234123457?lang=no")

    first, second = asyncio.run(worker.fetch(request)), asyncio.run(worker.fetch(request))
    assert (first.status, second.status, len(calls)) == (200, 200, 1)
    assert (first.headers["X-Cache"], second.headers["X-Cache"]) == ("miss", "hit")
    assert first.body == second.body
    assert json.loads(first.body)["product"]["name"] == "Brød"
    assert calls[0][1].startswith("ScanAndScore/")
