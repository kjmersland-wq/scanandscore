"""Port of the lookup functions in src/lib/additives.ts. The data is in tables.py."""

import re

from jsrt import WHITESPACE
from tables import ADDITIVES

_PREFIX = re.compile(r"^[a-z]{2}:", re.IGNORECASE | re.ASCII)
_CODE = re.compile(
    "e[" + re.escape(WHITESPACE) + "-]?([0-9]{3,4})([a-z]*)", re.IGNORECASE | re.ASCII
)
_ROMAN = re.compile(r"[ivx]+$")


def resolve_additive_code(raw: str):
    """Resolve any spelling ("E 322", "en:e322i", "e-472e") to the table's code."""
    match = _CODE.search(_PREFIX.sub("", raw))
    if not match:
        return None
    base = f"e{match.group(1)}"
    suffix = match.group(2).lower()
    if suffix and base + suffix in ADDITIVES:
        return base + suffix
    letter = _ROMAN.sub("", suffix)
    if letter and base + letter in ADDITIVES:
        return base + letter
    if base in ADDITIVES:
        return base
    # Not in the table: keep a letter variant (e150d) but drop roman sub-numbers (e322i).
    return base + letter if len(letter) == 1 else base


def lookup_additive(code: str, lang: str) -> dict:
    row = ADDITIVES.get(code)
    if row is None:
        return {"code": code, "risk": "unknown", "role": "other", "name": None}
    risk, role, names = row
    return {"code": code, "risk": risk, "role": role, "name": names[lang]}
