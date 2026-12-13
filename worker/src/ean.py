"""Port of src/lib/ean.ts."""

import re

from jsrt import WHITESPACE

_SEPARATORS = re.compile("[" + re.escape(WHITESPACE) + "-]")


def normalize_ean(value: str):
    """Validate an EAN-8 / EAN-13 (UPC-A gets a leading zero); None when invalid."""
    digits = _SEPARATORS.sub("", value)
    if not re.fullmatch(r"[0-9]+", digits):
        return None
    code = f"0{digits}" if len(digits) == 12 else digits
    if len(code) not in (8, 13):
        return None
    total = sum(int(d) * (3 if i % 2 == 0 else 1) for i, d in enumerate(reversed(code[:-1])))
    return code if (10 - total % 10) % 10 == int(code[-1]) else None
