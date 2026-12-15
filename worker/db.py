"""Stores scan results in Postgres (Neon). Best effort: scoring works without a database.

Set DATABASE_URL to turn it on. Only the ScanResult is stored, never anything about the caller.
"""

import asyncio
import json
import os
from pathlib import Path

import psycopg

SCHEMA = Path(__file__).resolve().parent / "schema.sql"
CONNECT_TIMEOUT = 3  # seconds
SAVE_TIMEOUT = 4

_schema_ready = False


def configured() -> bool:
    return bool(os.environ.get("DATABASE_URL"))


def connect():
    # prepare_threshold=None: Neon's pooled address does not keep prepared statements.
    return psycopg.connect(
        os.environ["DATABASE_URL"], connect_timeout=CONNECT_TIMEOUT, prepare_threshold=None
    )


def ensure_schema() -> None:
    """Creates the tables once per instance, in a transaction of its own that is committed."""
    global _schema_ready
    if _schema_ready:
        return
    # Comment lines are dropped first: they can contain semicolons.
    lines = (l for l in SCHEMA.read_text(encoding="utf-8").splitlines() if not l.startswith("--"))
    with connect() as connection:
        for statement in "\n".join(lines).split(";"):
            if statement.strip():
                connection.execute(statement)
    _schema_ready = True


def insert(body: bytes) -> None:
    result = json.loads(body)
    ensure_schema()
    with connect() as connection:  # commits on success, rolls back on error
        connection.execute(
            "INSERT INTO scans (ean, score, goal, lang, raw_data) "
            "VALUES (%s, %s, %s, %s, %s::jsonb)",
            (
                result["product"]["ean"],
                result["score"],
                result["goal"],
                result["lang"],
                body.decode("utf-8"),
            ),
        )


def ping() -> None:
    with connect() as connection:
        connection.execute("SELECT 1")


async def save(body: bytes) -> None:
    """Never raises and never waits longer than SAVE_TIMEOUT."""
    if not configured():
        return
    try:
        await asyncio.wait_for(asyncio.to_thread(insert, body), SAVE_TIMEOUT)
    except Exception as error:  # noqa: BLE001 - a broken database must not break the scan
        # Only the type: the message of a connection error can contain the address.
        print(f"saving the scan failed: {type(error).__name__}")


async def status() -> str:
    if not configured():
        return "not_configured"
    try:
        await asyncio.wait_for(asyncio.to_thread(ping), SAVE_TIMEOUT)
    except Exception as error:  # noqa: BLE001
        print(f"database check failed: {type(error).__name__}")
        return "unreachable"
    return "connected"


def insert_product(
    ean: str,
    lang: str,
    raw: dict,
    image: bytes | None,
    source: str,
    status: str,
    score: int,
    device_id: str | None = None,
) -> bool:
    """True when the product was added, False when this barcode already has one (first one wins)."""
    ensure_schema()
    with connect() as connection:
        cursor = connection.execute(
            "INSERT INTO contributed_products (ean, lang, raw_data, image, source, status, score, device_id) "
            "VALUES (%s, %s, %s::jsonb, %s, %s, %s, %s, %s) ON CONFLICT (ean) DO NOTHING",
            (ean, lang, json.dumps(raw, ensure_ascii=False), image, source, status, score, device_id),
        )
        return cursor.rowcount == 1


def read_product(ean: str):
    """(raw product, has_image, source, status) or None."""
    ensure_schema()
    with connect() as connection:
        row = connection.execute(
            "SELECT raw_data, image IS NOT NULL, source, status FROM contributed_products "
            "WHERE ean = %s",
            (ean,),
        ).fetchone()
    return None if row is None else (row[0], bool(row[1]), row[2], row[3])


def read_image(ean: str):
    ensure_schema()
    with connect() as connection:
        row = connection.execute(
            "SELECT image FROM contributed_products WHERE ean = %s", (ean,)
        ).fetchone()
    return None if row is None or row[0] is None else bytes(row[0])


async def add_product(
    ean: str,
    lang: str,
    raw: dict,
    image: bytes | None,
    source: str,
    status: str,
    score: int,
    device_id: str | None = None,
) -> bool:
    """Raises when the database fails: the caller must tell the visitor, unlike scan saving."""
    return await asyncio.wait_for(
        asyncio.to_thread(insert_product, ean, lang, raw, image, source, status, score, device_id),
        SAVE_TIMEOUT,
    )


def read_rewards(device_id: str):
    """(products this device added, {tier: expires_at}) for a device."""
    ensure_schema()
    with connect() as connection:
        count = connection.execute(
            "SELECT count(*) FROM contributed_products WHERE device_id = %s", (device_id,)
        ).fetchone()[0]
        rows = connection.execute(
            "SELECT tier, expires_at FROM contribution_rewards WHERE device_id = %s", (device_id,)
        ).fetchall()
    return int(count), {int(tier): expires for tier, expires in rows}


def insert_reward(device_id: str, tier: int, days: int) -> bool:
    """Claims a tier. The new Pro time starts when the device's current free Pro ends (or now), so
    rewards add up. True when claimed, False when this device already claimed the tier."""
    ensure_schema()
    with connect() as connection:
        start = connection.execute(
            "SELECT GREATEST(now(), COALESCE(MAX(expires_at), now())) FROM contribution_rewards "
            "WHERE device_id = %s",
            (device_id,),
        ).fetchone()[0]
        cursor = connection.execute(
            "INSERT INTO contribution_rewards (device_id, tier, expires_at) "
            "VALUES (%s, %s, %s + make_interval(days => %s)) ON CONFLICT DO NOTHING",
            (device_id, tier, start, days),
        )
        return cursor.rowcount == 1


async def get_rewards(device_id: str):
    return await asyncio.wait_for(asyncio.to_thread(read_rewards, device_id), SAVE_TIMEOUT)


async def claim_reward(device_id: str, tier: int, days: int) -> bool:
    return await asyncio.wait_for(
        asyncio.to_thread(insert_reward, device_id, tier, days), SAVE_TIMEOUT
    )


async def get_product(ean: str):
    """The contributed raw product for this barcode, or None. Never raises."""
    if not configured():
        return None
    try:
        found = await asyncio.wait_for(asyncio.to_thread(read_product, ean), SAVE_TIMEOUT)
    except Exception as error:  # noqa: BLE001 - fall back to Open Food Facts
        print(f"reading a contributed product failed: {type(error).__name__}")
        return None
    if found is None:
        return None
    raw, has_image, source, status = found
    raw = dict(raw)
    # Read by to_product: the app shows a small "added by a user" badge for these.
    raw["x_contributed"] = {
        "verifiedFamily": source == "verified-family",
        "preliminary": status == "preliminary",
    }
    if has_image:
        origin = os.environ.get("API_PUBLIC_ORIGIN", "https://scanandscore-api.vercel.app").rstrip("/")
        raw["image_front_small_url"] = f"{origin}/api/products/{ean}/image"
    return raw


async def get_image(ean: str):
    if not configured():
        return None
    try:
        return await asyncio.wait_for(asyncio.to_thread(read_image, ean), SAVE_TIMEOUT)
    except Exception as error:  # noqa: BLE001
        print(f"reading a product image failed: {type(error).__name__}")
        return None


def read_off_cache(ean: str):
    """(raw product, age in seconds) or None."""
    ensure_schema()
    with connect() as connection:
        row = connection.execute(
            "SELECT raw_data, EXTRACT(EPOCH FROM now() - fetched_at) FROM off_products WHERE ean = %s",
            (ean,),
        ).fetchone()
    return None if row is None else (row[0], float(row[1]))


def write_off_cache(ean: str, raw: dict) -> None:
    ensure_schema()
    with connect() as connection:
        connection.execute(
            "INSERT INTO off_products (ean, raw_data) VALUES (%s, %s::jsonb) "
            "ON CONFLICT (ean) DO UPDATE SET raw_data = EXCLUDED.raw_data, fetched_at = now()",
            (ean, json.dumps(raw, ensure_ascii=False)),
        )


async def get_off_cache(ean: str):
    """(raw product, age in seconds) from the shared cache, or None. Never raises."""
    if not configured():
        return None
    try:
        return await asyncio.wait_for(asyncio.to_thread(read_off_cache, ean), SAVE_TIMEOUT)
    except Exception as error:  # noqa: BLE001 - fall back to Open Food Facts
        print(f"reading the shared cache failed: {type(error).__name__}")
        return None


async def put_off_cache(ean: str, raw: dict) -> None:
    """Best effort: a failed write only means the next visitor asks Open Food Facts again."""
    if not configured():
        return
    try:
        await asyncio.wait_for(asyncio.to_thread(write_off_cache, ean, raw), SAVE_TIMEOUT)
    except Exception as error:  # noqa: BLE001
        print(f"writing the shared cache failed: {type(error).__name__}")


PRODUCTS_INDEX_LIMIT = 8000


def read_products_index() -> list[dict]:
    """Products we know by name (scanned ones from the shared cache plus contributed ones), newest first."""
    ensure_schema()
    with connect() as connection:
        rows = connection.execute(
            "SELECT ean, name FROM ("
            " SELECT ean, raw_data->>'product_name' AS name, fetched_at AS at FROM off_products"
            " UNION ALL"
            " SELECT ean, raw_data->>'product_name' AS name, created_at AS at FROM contributed_products"
            ") AS known WHERE name IS NOT NULL AND length(trim(name)) > 1 "
            "ORDER BY at DESC LIMIT %s",
            (PRODUCTS_INDEX_LIMIT * 2,),
        ).fetchall()
    seen: dict[str, str] = {}
    for ean, name in rows:
        if ean not in seen and ean.isdigit() and len(ean) in (8, 12, 13, 14):
            seen[ean] = name.strip()
    return [{"ean": ean, "name": name} for ean, name in list(seen.items())[:PRODUCTS_INDEX_LIMIT]]


async def get_products_index() -> list[dict]:
    """Never raises: the sitemap then lists only the fixed pages."""
    if not configured():
        return []
    try:
        return await asyncio.wait_for(asyncio.to_thread(read_products_index), SAVE_TIMEOUT)
    except Exception as error:  # noqa: BLE001
        print(f"reading the product index failed: {type(error).__name__}")
        return []
