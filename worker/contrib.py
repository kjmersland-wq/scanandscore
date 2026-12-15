"""Validation of a product that a visitor adds for a barcode Open Food Facts does not know.

The result has the shape of an Open Food Facts product (`raw`), so the existing scoring engine
reads it without changes. Everything is checked here: the request comes from the open internet.
"""

import base64
import binascii
import hashlib
import hmac
import os
import re
import time

from ean import normalize_ean
from scoring import LANGS

MAX_NAME = 120
MAX_BRAND = 80
MAX_INGREDIENTS = 4000
MAX_IMAGE_BYTES = 300_000
MAX_BODY_BYTES = 1_000_000

# Per 100 g, the limits a real product cannot exceed. kcal reaches 900 for pure fat.
NUTRIENT_KEYS = {
    "kcal": ("energy-kcal_100g", 900),
    "sugar": ("sugars_100g", 100),
    "carbs": ("carbohydrates_100g", 100),
    "salt": ("salt_100g", 100),
    "satFat": ("saturated-fat_100g", 100),
    "fiber": ("fiber_100g", 100),
    "protein": ("proteins_100g", 100),
}
_CONTROL = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f  ]")
_E_NUMBER = re.compile(r"(?<![A-Za-z0-9])E[\s-]?(\d{3,4}[a-i]?)(?![A-Za-z0-9])", re.IGNORECASE)
_DATA_JPEG = re.compile(r"^data:image/jpe?g;base64,([A-Za-z0-9+/=\s]+)$")


class Invalid(ValueError):
    """The submission is not acceptable. The message is a short machine-readable reason."""


def _text(value, limit, field, required=False, multiline=False):
    if value is None:
        value = ""
    if not isinstance(value, str):
        raise Invalid(f"{field}_invalid")
    value = _CONTROL.sub("", value).strip()
    if not multiline:
        value = re.sub(r"\s+", " ", value)
    if required and not value:
        raise Invalid(f"{field}_required")
    if len(value) > limit:
        raise Invalid(f"{field}_too_long")
    return value


def _number(value, limit, field):
    if value is None or value == "":
        return None
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        raise Invalid(f"{field}_invalid")
    if not (0 <= value <= limit) or value != value:
        raise Invalid(f"{field}_out_of_range")
    return round(float(value), 2)


def additive_tags(ingredients: str) -> list:
    """E numbers written in the ingredient list, as Open Food Facts tags (en:e330)."""
    seen = dict.fromkeys(f"en:e{m.group(1).lower()}" for m in _E_NUMBER.finditer(ingredients))
    return list(seen)


def ingredient_count(ingredients: str) -> int:
    """Top-level ingredients: commas inside parentheses or brackets do not count."""
    depth, count, started = 0, 0, False
    for char in ingredients:
        if char in "([":
            depth += 1
        elif char in ")]":
            depth = max(0, depth - 1)
        elif char in ",;" and depth == 0:
            count += 1 if started else 0
            started = False
            continue
        if not char.isspace():
            started = True
    return count + (1 if started else 0)


def decode_image(data_url):
    """Bytes of a JPEG sent as a data URL, or None when no image was sent."""
    if data_url in (None, ""):
        return None
    if not isinstance(data_url, str):
        raise Invalid("image_invalid")
    match = _DATA_JPEG.match(data_url.strip())
    if not match:
        raise Invalid("image_invalid")
    try:
        data = base64.b64decode(match.group(1), validate=False)
    except (binascii.Error, ValueError) as error:
        raise Invalid("image_invalid") from error
    if len(data) > MAX_IMAGE_BYTES:
        raise Invalid("image_too_large")
    if not data.startswith(b"\xff\xd8\xff"):
        raise Invalid("image_invalid")
    return data


# Free Pro time for products a device has added: (products needed, days of Pro).
REWARD_TIERS = ((5, 30), (15, 90), (50, 365))
_DEVICE_ID = re.compile(r"^[A-Za-z0-9-]{16,64}$")


def clean_device_id(value):
    """The browser's random device id, or None when missing or malformed."""
    return value if isinstance(value, str) and _DEVICE_ID.match(value) else None


def reward_days(tier):
    """Days of Pro for a tier (the number of products it needs), or None when there is no such tier."""
    return next((days for need, days in REWARD_TIERS if need == tier), None)


def clean(payload):
    """Returns (ean, lang, raw product, image bytes or None) or raises Invalid."""
    if not isinstance(payload, dict):
        raise Invalid("body_invalid")
    ean = normalize_ean(str(payload.get("ean", "")))
    if ean is None:
        raise Invalid("ean_invalid")
    lang = payload.get("lang")
    if lang not in LANGS:
        raise Invalid("lang_invalid")

    name = _text(payload.get("name"), MAX_NAME, "name", required=True)
    brand = _text(payload.get("brand"), MAX_BRAND, "brand")
    ingredients = _text(
        payload.get("ingredients"), MAX_INGREDIENTS, "ingredients", required=True, multiline=True
    )
    given = payload.get("nutrients")
    if given is None:
        given = {}
    if not isinstance(given, dict):
        raise Invalid("nutrients_invalid")
    nutriments = {}
    for key, (off_key, limit) in NUTRIENT_KEYS.items():
        number = _number(given.get(key), limit, key)
        if number is not None:
            nutriments[off_key] = number

    raw = {
        "product_name": name,
        "brands": brand,
        "ingredients_text": ingredients,
        "ingredients_n": ingredient_count(ingredients),
        "additives_tags": additive_tags(ingredients),
        "nutriments": nutriments,
    }
    return ean, lang, raw, decode_image(payload.get("image"))


def verify_family(token) -> bool:
    """True when the token was signed by the app's family login (FAMILY_TOKEN_SECRET) and is not
    expired. Without the secret nobody is verified. The token says who, never the password."""
    secret = os.environ.get("FAMILY_TOKEN_SECRET", "").strip()
    if not secret or not isinstance(token, str) or token.count(".") != 1:
        return False
    encoded, signature = token.split(".")
    try:
        payload = base64.urlsafe_b64decode(encoded + "=" * (-len(encoded) % 4))
    except (binascii.Error, ValueError):
        return False
    expected = hmac.new(secret.encode(), payload, hashlib.sha256).hexdigest()
    if not hmac.compare_digest(expected, signature):
        return False
    try:
        return int(payload.decode().rsplit("|", 1)[1]) > time.time()
    except (UnicodeDecodeError, IndexError, ValueError):
        return False
