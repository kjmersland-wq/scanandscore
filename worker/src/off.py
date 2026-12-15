"""Port of the data mapping in src/lib/off.ts. The network call lives in entry.py."""

from jsrt import to_number, trim

FIELDS = ",".join((
    "code", "product_name", "generic_name", "brands", "quantity", "nova_group", "additives_tags",
    "categories_tags", "ingredients_n", "image_front_small_url", "image_front_url", "nutriments",
    "ingredients_text", "ingredients_text_pl", "ingredients_text_nb", "ingredients_text_no",
    "ingredients_text_de", "ingredients_text_en", "ingredients_analysis_tags",
))
_TEXT_KEYS = (
    "ingredients_text", "ingredients_text_pl", "ingredients_text_nb",
    "ingredients_text_no", "ingredients_text_de", "ingredients_text_en",
)


def product_url(ean: str) -> str:
    return f"https://world.openfoodfacts.org/api/v2/product/{ean}.json?fields={FIELDS}"


def extract_raw(body):
    """The `product` object of an Open Food Facts response, or None when there is none."""
    if not isinstance(body, dict):
        return None
    status, raw = body.get("status"), body.get("product")
    if isinstance(status, bool) or status != 1 or not isinstance(raw, dict):
        return None
    return raw


def _str(value) -> str:
    return trim(value) if isinstance(value, str) else ""


def _strings(value) -> list:
    return [v for v in value if isinstance(v, str)] if isinstance(value, list) else []


def to_product(ean: str, raw: dict) -> dict:
    nutriments = raw.get("nutriments")
    if not isinstance(nutriments, dict):
        nutriments = {}
    nova = to_number(raw.get("nova_group"))
    texts = dict.fromkeys(filter(None, (_str(raw.get(key)) for key in _TEXT_KEYS)))  # ordered set

    flags = raw.get("x_contributed")

    def nutrient(key):
        return to_number(nutriments.get(key))

    product = {
        "ean": ean,
        "name": _str(raw.get("product_name")) or _str(raw.get("generic_name")) or ean,
        "brand": trim(_str(raw.get("brands")).split(",")[0]),
        "image": _str(raw.get("image_front_small_url")) or _str(raw.get("image_front_url")) or None,
        "quantity": _str(raw.get("quantity")),
        "nova": int(nova) if nova in (1, 2, 3, 4) else None,
        "categories": _strings(raw.get("categories_tags")),
        "nutrients": {
            "kcal": nutrient("energy-kcal_100g"),
            "sugar": nutrient("sugars_100g"),
            "carbs": nutrient("carbohydrates_100g"),
            "salt": nutrient("salt_100g"),
            "satFat": nutrient("saturated-fat_100g"),
            "fiber": nutrient("fiber_100g"),
            "protein": nutrient("proteins_100g"),
        },
        "additiveTags": _strings(raw.get("additives_tags")),
        "ingredientsText": " | ".join(texts),
        "ingredientsCount": to_number(raw.get("ingredients_n")),
        "analysisTags": _strings(raw.get("ingredients_analysis_tags")),
    }
    if isinstance(flags, dict):  # a product that a visitor added (see contrib.py)
        product["contributed"] = {
            "verifiedFamily": flags.get("verifiedFamily") is True,
            "preliminary": flags.get("preliminary") is not False,
        }
    return product
