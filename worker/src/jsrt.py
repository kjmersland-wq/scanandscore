"""The parts of JavaScript behaviour that scoring.ts relies on, where Python differs.

Without these the two engines would disagree: Python's round() rounds halves to even,
str(5.0) is "5.0", float() accepts "nan" and "1_000", and strip() trims other characters.
"""

import math
import re
from decimal import Decimal

# What String.prototype.trim() and \s treat as white space.
WHITESPACE = (
    "\t\n\v\f\r           "
    "       　﻿"
)

_DECIMAL = re.compile(r"[+-]?(?:Infinity|(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?)", re.ASCII)
_RADIX = re.compile(r"0(?:[xX][0-9a-fA-F]+|[oO][0-7]+|[bB][01]+)")


def trim(value: str) -> str:
    return value.strip(WHITESPACE)


def js_round(x):
    """Math.round: halves go towards +infinity (-22.5 -> -22)."""
    if not math.isfinite(x):
        return x
    floor = math.floor(x)
    rounded = floor + 1 if x - floor >= 0.5 else floor
    return type(x)(rounded)  # keep floats as floats, so 1e+308 is not printed digit by digit


def to_number(value):
    """Number(value) for numbers and strings; None for anything that is not finite."""
    try:
        if isinstance(value, bool):
            return None
        if isinstance(value, (int, float)):
            number = float(value)
        elif isinstance(value, str):
            text = trim(value)
            if text == "":
                number = 0.0
            elif _RADIX.fullmatch(text):
                number = float(int(text, 0))
            elif _DECIMAL.fullmatch(text):
                number = float(text)
            else:
                return None
        else:
            return None
    except OverflowError:
        return None
    return number if math.isfinite(number) else None


def plain(number):
    """Write 5.0 as 5, the way JSON.stringify and String() do."""
    if isinstance(number, float) and number.is_integer() and abs(number) < 1e21:
        return int(number)
    return number


def number_text(number) -> str:
    """String(number), used inside factor labels."""
    if number == math.inf:
        return "Infinity"
    if number == -math.inf:
        return "-Infinity"
    value = plain(number)
    if isinstance(number, float) and isinstance(value, int):
        # JavaScript pads the shortest digits with zeros; int() would show the binary value.
        return format(Decimal(repr(number)), ".0f")
    return str(value)
