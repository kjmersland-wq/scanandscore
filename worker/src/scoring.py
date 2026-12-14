"""1:1 port of src/lib/scoring.ts. Pure and deterministic: no I/O, clock or randomness.

A product is a dict with the same keys as the TypeScript `Product`, and the result has the
same keys, in the same order, as `ScanResult`. Change scoring.ts and this file together.
"""

import re

from additives import lookup_additive, resolve_additive_code
from jsrt import WHITESPACE, js_round, number_text, plain
from tables import TEXTS

GOALS = ("clean", "satiety", "lowcarb")
FREE_GOAL = "clean"
LANGS = ("pl", "no", "de", "en")

HIDDEN = {
    "sugar": (
        "glucose-fructose", "glukose-fruktose", "glukozowo-fruktozow", "fructose-glucose", "fruktose-glukose",
        "fruktozowo-glukozow", "glucose syrup", "glukosesirup", "syrop glukozowy", "corn syrup", "maissirup",
        "maltodextrin", "maltodekstrin", "maltodekstryn", "dextrose", "dekstrose", "dekstroza", "invert sugar",
        "invertsukker", "cukier inwertowany", "invertzucker", "sirop de glucose",
    ),
    "palm": ("palm oil", "palm fat", "palmeolje", "palmefett", "olej palmowy", "tłuszcz palmowy", "palmöl", "palmfett", "palme"),
    "hydro": ("hydrogenated", "herdet", "utwardzon", "gehärtet", "hydrogén"),
    "filler": (
        "modified starch", "modifisert stivelse", "skrobia modyfikowana", "modifizierte stärke",
        "mechanically separated", "mekanisk utbeinet", "oddzielone mechanicznie", "separatorenfleisch", "amidon modifié",
    ),
}
SOURDOUGH = ("sourdough", "surdeig", "zakwas", "sauerteig")
YEAST = ("yeast", "gjær", "drożdż", "hefe")
FAST_CARBS = (
    ("maltodextrin", "maltodekstrin", "maltodekstryn"),
    ("syrup", "sirup", "syrop"),
    ("starch", "stivelse", "skrobia", "stärke"),
)
STAPLES = ("en:breads", "en:fishes", "en:seafood", "en:dairies", "en:legumes-and-their-products")

# Same data, different weighting per goal.
WEIGHTS = {
    "clean": {"sugar": 1, "nova": 1, "additives": 1},
    "satiety": {"sugar": 1.5, "nova": 0.6, "additives": 0.6},
    "lowcarb": {"sugar": 1.5, "nova": 0.6, "additives": 0.6},
}

# JavaScript's \b and \d are ASCII-only, its \s is not.
_E_NUMBER = re.compile(r"\be[" + re.escape(WHITESPACE) + r"-]?[0-9]{3,4}[a-z]?\b", re.ASCII)
_PLACEHOLDER = re.compile(r"\{([A-Za-z0-9_]+)\}")


def parse_goal(value) -> str:
    return value if value in GOALS else FREE_GOAL


def grade_for(score) -> str:
    if score >= 75:
        return "great"
    if score >= 50:
        return "ok"
    if score >= 25:
        return "limit"
    return "avoid"


def translate(lang: str, key: str, variables: dict | None = None) -> str:
    template = TEXTS[lang][key]
    if not variables:
        return template
    return _PLACEHOLDER.sub(
        lambda m: number_text(variables[m.group(1)]) if m.group(1) in variables else m.group(0),
        template,
    )


def _has_any(text, words) -> bool:
    return any(word in text for word in words)


def _round1(n):
    return js_round(n * 10) / 10


def _or_zero(n):
    return 0 if n is None else n


def score_product(product: dict, goal: str, lang: str) -> dict:
    w = WEIGHTS[goal]
    n = product["nutrients"]
    text = f"{product['ingredientsText']} {product['name']}".lower()
    is_beverage = "en:beverages" in product["categories"]
    factors = []

    def add(key, points, variables=None):
        rounded = js_round(points)
        if rounded != 0:
            factors.append({"id": key, "points": int(rounded), "label": translate(lang, key, variables)})

    # Additives: tags from the database plus any E numbers written in the ingredient list.
    codes = set()
    for raw in [*product["additiveTags"], *_E_NUMBER.findall(text)]:
        code = resolve_additive_code(raw)
        if code:
            codes.add(code)
    additives = [lookup_additive(code, lang) for code in sorted(codes)]

    def count(risk):
        return sum(1 for a in additives if a["risk"] == risk)

    red = count("red")

    # A. Nutrition balance per 100 g/ml
    if n["sugar"] is not None:
        v = {"v": _round1(n["sugar"])}
        low, mid, high = (1, 5, 8) if is_beverage else (5, 12.5, 22.5)
        if n["sugar"] <= low:
            add("f_sugar_low", 4, v)
        elif n["sugar"] > high:
            add("f_sugar_high", (-18 if is_beverage else -15) * w["sugar"], v)
        elif n["sugar"] > mid:
            add("f_sugar_mid", (-10 if is_beverage else -8) * w["sugar"], v)
    if n["salt"] is not None:
        v = {"v": _round1(n["salt"])}
        if n["salt"] <= 0.3:
            add("f_salt_low", 3, v)
        elif n["salt"] > 1.8:
            add("f_salt_high", -10, v)
        elif n["salt"] > 1.2:
            add("f_salt_mid", -5, v)
    if n["satFat"] is not None:
        v = {"v": _round1(n["satFat"])}
        if n["satFat"] <= 1.5:
            add("f_satfat_low", 3, v)
        elif n["satFat"] > 10:
            add("f_satfat_high", -10, v)
        elif n["satFat"] > 5:
            add("f_satfat_mid", -5, v)
    if n["fiber"] is not None and n["fiber"] >= 3:
        add("f_fiber", 8 if n["fiber"] >= 6 else 5, {"v": _round1(n["fiber"])})
    if n["protein"] is not None and n["protein"] >= 6:
        add("f_protein", 6 if n["protein"] >= 12 else 3, {"v": _round1(n["protein"])})

    # Processing level, weighed against category: a fibre-rich bread is not a soda.
    nutritious_staple = (
        any(c in STAPLES for c in product["categories"])
        and (_or_zero(n["fiber"]) >= 5 or _or_zero(n["protein"]) >= 10)
        and red == 0
    )
    nova = product["nova"]
    if nova == 1:
        add("f_nova1", 25 * w["nova"])
    elif nova == 2:
        add("f_nova2", 10 * w["nova"])
    elif nova == 3:
        add("f_nova3_good" if nutritious_staple else "f_nova3", (12 if nutritious_staple else 8) * w["nova"])
    elif nova == 4:
        add("f_nova4_soft" if nutritious_staple else "f_nova4", (-6 if nutritious_staple else -20) * w["nova"])

    # E numbers
    ingredients_known = (
        product["ingredientsText"].strip(WHITESPACE) != "" or product["ingredientsCount"] is not None
    )
    if not additives:
        if ingredients_known:
            add("f_add_none", 8 * w["additives"])
    else:
        add("f_add_red", max(-30, red * -10) * w["additives"], {"n": red})
        add("f_add_yellow", max(-12, count("yellow") * -4) * w["additives"], {"n": count("yellow")})
        add("f_add_unknown", max(-6, count("unknown") * -2) * w["additives"], {"n": count("unknown")})

    # Purity radar
    hidden = []
    sugar_hits = sum(1 for word in HIDDEN["sugar"] if word in text)
    if sugar_hits > 0:
        hidden.append({"id": "sugar", "label": translate(lang, "h_sugar")})
        add("f_hid_sugar", max(-12, sugar_hits * -6) * w["sugar"])
    if _has_any(text, HIDDEN["palm"]):
        hidden.append({"id": "palm", "label": translate(lang, "h_palm")})
        add("f_hid_palm", -6)
    if _has_any(text, HIDDEN["hydro"]):
        hidden.append({"id": "hydro", "label": translate(lang, "h_hydro")})
        add("f_hid_hydro", -12)
    if _has_any(text, HIDDEN["filler"]):
        hidden.append({"id": "filler", "label": translate(lang, "h_filler")})
        add("f_hid_filler", -4)

    # Bread & sourdough
    if _has_any(text, SOURDOUGH):
        cheats = any(a["role"] in ("emulsifier", "preservative") for a in additives)
        if cheats:
            add("f_sourdough_fake", -12)
        elif (
            not additives
            and product["ingredientsCount"] is not None
            and product["ingredientsCount"] <= 5
            and not _has_any(text, YEAST)
        ):
            add("f_sourdough_real", 15)

    # B. Goal-specific factors
    if goal == "satiety" and n["kcal"] is not None and n["kcal"] > 0:
        filling = ((_or_zero(n["protein"]) + _or_zero(n["fiber"])) / n["kcal"]) * 100
        v = {"v": _round1(filling)}
        if filling >= 8:
            add("f_satiety_high", 20, v)
        elif filling >= 5:
            add("f_satiety_mid", 12, v)
        elif filling < 1.5:
            add("f_satiety_low", -8, v)
        e = {"v": js_round(n["kcal"])}
        if n["kcal"] > 400:
            add("f_energy_high", -15, e)
        elif n["kcal"] > 250:
            add("f_energy_mid", -8, e)
        elif n["kcal"] < 100 and not (is_beverage and _or_zero(n["sugar"]) > 2.5):
            add("f_energy_low", 6, e)
    if goal == "lowcarb":
        if n["carbs"] is not None:
            v = {"v": _round1(n["carbs"])}
            if n["carbs"] <= 5:
                add("f_carbs_vlow", 20, v)
            elif n["carbs"] <= 10:
                add("f_carbs_low", 10, v)
            elif n["carbs"] > 40:
                add("f_carbs_high", -22, v)
            elif n["carbs"] > 20:
                add("f_carbs_mid", -12, v)
            if n["carbs"] <= 10 and _or_zero(n["protein"]) >= 15:
                add("f_lc_protein", 6)
        fast = sum(1 for group in FAST_CARBS if _has_any(text, group))
        if fast > 0:
            add("f_fastcarbs", fast * -5)

    total = 50 + sum(f["points"] for f in factors)
    score = min(100, max(0, total))
    nutrition_missing = n["sugar"] is None or n["salt"] is None or n["satFat"] is None
    count_value = product["ingredientsCount"]

    return {
        "product": {
            **product,
            "nutrients": {k: None if v is None else plain(v) for k, v in n.items()},
            "ingredientsCount": None if count_value is None else plain(count_value),
        },
        "goal": goal,
        "lang": lang,
        "score": score,
        "grade": grade_for(score),
        "factors": sorted(factors, key=lambda f: -f["points"]),  # stable, like Array.sort
        "additives": additives,
        "hidden": hidden,
        "partial": nutrition_missing or not ingredients_known or nova is None,
    }
