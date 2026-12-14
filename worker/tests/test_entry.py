"""entry.py against real SQL (SQLite runs D1's dialect). The Workers modules are stand-ins."""

import asyncio
import json
import sqlite3
import sys
import types
from pathlib import Path

MIGRATIONS = Path(__file__).resolve().parents[1] / "migrations"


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
        for migration in sorted(MIGRATIONS.glob("*.sql")):
            self.db.executescript(migration.read_text())

    def prepare(self, sql):
        return Statement(self.db, sql)


class FakeResponse:
    def __init__(self, body=None, status=200, headers=None):
        self.body, self.status, self.headers = body, status, headers

    async def text(self):
        return self.body


def load_entry(monkeypatch):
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

    return entry, calls


def test_budget_is_shared_and_refills_after_a_minute(monkeypatch):
    entry, _ = load_entry(monkeypatch)
    database = Database()
    first, second = entry.D1Store(database, 3), entry.D1Store(database, 3)

    async def take(store, times):
        return [await store.reserve() for _ in range(times)]

    assert asyncio.run(take(first, 2)) == [True, True]
    assert asyncio.run(take(second, 2)) == [True, False]
    database.db.execute("UPDATE off_calls SET at = at - 61")
    assert asyncio.run(take(second, 1)) == [True]


def test_worker_fetches_once_then_reads_d1(monkeypatch):
    entry, calls = load_entry(monkeypatch)
    worker = entry.Default()
    worker.env = types.SimpleNamespace(DB=Database())
    request = types.SimpleNamespace(method="GET", url="https://api.test/api/scan/5901234123457?lang=no")

    first, second = asyncio.run(worker.fetch(request)), asyncio.run(worker.fetch(request))
    assert (first.status, second.status, len(calls)) == (200, 200, 1)
    assert (first.headers["X-Cache"], second.headers["X-Cache"]) == ("miss", "hit")
    assert first.body == second.body
    assert json.loads(first.body)["product"]["name"] == "Brød"
    assert calls[0][1].startswith("ScanAndScore/")


def test_contact_secret_goes_into_the_user_agent(monkeypatch):
    entry, calls = load_entry(monkeypatch)
    worker = entry.Default()
    worker.env = types.SimpleNamespace(DB=Database(), OFF_CONTACT="post@example.com")
    request = types.SimpleNamespace(method="GET", url="https://api.test/api/scan/5901234123457")
    asyncio.run(worker.fetch(request))
    assert calls[0][1] == "ScanAndScore/1.0 (post@example.com)"
