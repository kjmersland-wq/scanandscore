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


def insert(body: bytes) -> None:
    global _schema_ready
    result = json.loads(body)
    with connect() as connection:  # commits on success, rolls back on error
        if not _schema_ready:
            for statement in SCHEMA.read_text(encoding="utf-8").split(";\n"):
                if statement.strip():
                    connection.execute(statement)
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
    _schema_ready = True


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
