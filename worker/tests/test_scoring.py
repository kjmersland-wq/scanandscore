"""src/test/scoring.test.ts in Python, one test per `it`."""

import pytest

from additives import lookup_additive, resolve_additive_code
from ean import normalize_ean
from scoring import score_product

BASE = {
    "ean": "5901234123457",
    "name": "Test",
    "brand": "",
    "image": None,
    "quantity": "",
    "nova": 3,
    "categories": ["en:breads"],
    "nutrients": {"kcal": 240, "sugar": 2, "carbs": 45, "salt": 1.1, "satFat": 0.4, "fiber": 7, "protein": 8},
    "additiveTags": [],
    "ingredientsText": "",
    "ingredientsCount": None,
}
SOURDOUGH = {**BASE, "ingredientsText": "mąka żytnia, woda, zakwas żytni, sól", "ingredientsCount": 4}


def ids(product, goal="clean"):
    return [f["id"] for f in score_product(product, goal, "en")["factors"]]


def test_accepts_valid_ean():
    assert normalize_ean("5901234123457") == "5901234123457"
    assert normalize_ean("96385074") == "96385074"


@pytest.mark.parametrize("value", ["5901234123458", "96385075", "12345"])
def test_rejects_wrong_check_digit_and_length(value):
    assert normalize_ean(value) is None


def test_classifies_additives():
    assert lookup_additive("e300", "en")["risk"] == "green"
    assert lookup_additive("e450", "en")["risk"] == "yellow"
    for code in ("e250", "e951", "e102"):
        assert lookup_additive(code, "en")["risk"] == "red"


def test_resolves_tags_and_label_spellings():
    assert resolve_additive_code("en:e322i") == "e322"
    assert resolve_additive_code("E 472e") == "e472e"


def test_rewards_real_sourdough():
    assert "f_sourdough_real" in ids(SOURDOUGH)


def test_no_reward_with_yeast_or_many_ingredients():
    with_yeast = {**SOURDOUGH, "ingredientsText": SOURDOUGH["ingredientsText"] + ", drożdże"}
    assert "f_sourdough_real" not in ids(with_yeast)
    assert "f_sourdough_real" not in ids({**SOURDOUGH, "ingredientsCount": 6})


@pytest.mark.parametrize("cheat", ["E471", "E472e", "E282"])
def test_exposes_fake_sourdough(cheat):
    result = ids({**SOURDOUGH, "ingredientsText": f"{SOURDOUGH['ingredientsText']}, {cheat}"})
    assert "f_sourdough_fake" in result
    assert "f_sourdough_real" not in result


def test_bread_is_not_punished_like_soda():
    bread = score_product({**BASE, "nova": 4}, "clean", "en")
    soda = score_product(
        {
            **BASE,
            "nova": 4,
            "categories": ["en:beverages"],
            "nutrients": {"kcal": 42, "sugar": 10.6, "carbs": 10.6, "salt": 0, "satFat": 0, "fiber": 0, "protein": 0},
        },
        "clean",
        "en",
    )
    assert "f_nova4_soft" in [f["id"] for f in bread["factors"]]
    assert "f_nova4" in [f["id"] for f in soda["factors"]]
    assert bread["score"] > soda["score"]


def test_purity_radar():
    text = "syrop glukozowo-fruktozowy, maltodekstrin, olej palmowy, herdet fett"
    result = score_product({**BASE, "ingredientsText": text}, "clean", "en")
    assert [h["id"] for h in result["hidden"]] == ["sugar", "palm", "hydro"]


@pytest.mark.parametrize("goal", ["clean", "satiety", "lowcarb"])
def test_scores_stay_within_bounds(goal):
    assert 0 <= score_product(BASE, goal, "en")["score"] <= 100


def test_low_carb_flags_bread():
    assert "f_carbs_high" in ids(BASE, "lowcarb")
    assert score_product(BASE, "lowcarb", "en")["score"] < score_product(BASE, "clean", "en")["score"]


def test_satiety_rewards_protein_and_fibre():
    skyr = {
        **BASE,
        "categories": ["en:dairies"],
        "nutrients": {"kcal": 60, "sugar": 4, "carbs": 4, "salt": 0.1, "satFat": 0.1, "fiber": 0, "protein": 11},
    }
    assert "f_satiety_high" in ids(skyr, "satiety")
