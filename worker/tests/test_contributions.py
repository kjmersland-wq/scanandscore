import base64
import hashlib
import hmac
import json
import time

import pytest
from fastapi.testclient import TestClient

import app as vercel
import contrib
import db

client = TestClient(vercel.app)
JPEG = b"\xff\xd8\xff\xe0" + b"0" * 100
DATA_URL = "data:image/jpeg;base64," + base64.b64encode(JPEG).decode()
EAN = "7038010000119"


def ean_with_check(twelve):
    total = sum(int(d) * (3 if i % 2 == 0 else 1) for i, d in enumerate(reversed(twelve)))
    return twelve + str((10 - total % 10) % 10)


def body(**changes):
    value = {
        "ean": EAN,
        "lang": "no",
        "name": "  Havrekjeks  ",
        "brand": "Fjordland",
        "ingredients": "Havre (62 %), hvete, sukker, salt, E330, E 471.",
        "nutrients": {"kcal": 410, "sugar": 3.2, "salt": 1.1},
        "image": DATA_URL,
    }
    value.update(changes)
    return value


class FakeDb:
    def __init__(self):
        self.products = {}

    async def add_product(self, ean, lang, raw, image, source, status, score):
        if ean in self.products:
            return False
        self.products[ean] = (lang, raw, image, source, status, score)
        return True

    async def get_product(self, ean):
        if ean not in self.products:
            return None
        raw = dict(self.products[ean][1])
        raw["x_contributed"] = {
            "verifiedFamily": self.products[ean][3] == "verified-family",
            "preliminary": self.products[ean][4] == "preliminary",
        }
        if self.products[ean][2]:
            raw["image_front_small_url"] = f"https://api.example/api/products/{ean}/image"
        return raw

    async def get_image(self, ean):
        return self.products[ean][2] if ean in self.products else None


@pytest.fixture(autouse=True)
def fresh(monkeypatch):
    fake = FakeDb()
    monkeypatch.setenv("DATABASE_URL", "postgresql://unused")
    monkeypatch.setattr(db, "add_product", fake.add_product)
    monkeypatch.setattr(db, "get_product", fake.get_product)
    monkeypatch.setattr(db, "get_image", fake.get_image)
    monkeypatch.setattr(db, "insert", lambda body: None)
    monkeypatch.setattr(vercel, "store", vercel.ContributedFirstStore())
    monkeypatch.setattr(vercel, "read_off", lambda ean: None)
    monkeypatch.setattr(vercel, "submissions", {})
    return fake


def post(payload, **kwargs):
    # text/plain, as the browser sends it: a simple request without a CORS preflight.
    return client.post(
        "/api/products", content=json.dumps(payload), headers={"Content-Type": "text/plain"}, **kwargs
    )


def test_a_contributed_product_is_scored_on_the_next_scan(fresh):
    assert client.get(f"/api/scan/{EAN}").status_code == 404  # now remembered as unknown
    response = post(body())
    assert response.status_code == 201
    scan = client.get(f"/api/scan/{EAN}?lang=no&goal=clean")
    assert scan.status_code == 200
    product = scan.json()["product"]
    assert product["name"] == "Havrekjeks"
    assert product["brand"] == "Fjordland"
    assert product["image"] == f"https://api.example/api/products/{EAN}/image"
    assert product["nutrients"]["kcal"] == 410
    assert product["ingredientsCount"] == 6
    assert {"E330", "E471"} <= {a["code"].upper().replace(" ", "") for a in scan.json()["additives"]}


def test_another_instance_that_remembered_the_barcode_as_unknown_still_finds_it(fresh, monkeypatch):
    other = vercel.ContributedFirstStore()
    monkeypatch.setattr(vercel, "store", other)
    assert client.get(f"/api/scan/{EAN}").status_code == 404
    fresh.products[EAN] = ("no", contrib.clean(body())[2], None, "user-contributed", "preliminary", 50)
    assert client.get(f"/api/scan/{EAN}").status_code == 200


def test_the_first_product_wins_and_open_food_facts_is_never_shadowed(monkeypatch):
    assert post(body()).status_code == 201
    assert post(body(name="Annet navn")).status_code == 409
    monkeypatch.setattr(vercel, "read_off", lambda ean: {"product_name": "Finnes allerede"})
    assert post(body(ean="4006381333931")).status_code == 409


@pytest.mark.parametrize(
    "changes, reason",
    [
        ({"ean": "123"}, "ean_invalid"),
        ({"lang": "xx"}, "lang_invalid"),
        ({"name": "   "}, "name_required"),
        ({"ingredients": ""}, "ingredients_required"),
        ({"name": "x" * 121}, "name_too_long"),
        ({"nutrients": {"kcal": 5000}}, "kcal_out_of_range"),
        ({"nutrients": {"sugar": "mye"}}, "sugar_invalid"),
        ({"image": "data:image/png;base64,AAAA"}, "image_invalid"),
        ({"image": "data:image/jpeg;base64," + base64.b64encode(b"not a jpeg").decode()}, "image_invalid"),
        ({"image": "data:image/jpeg;base64," + base64.b64encode(b"\xff\xd8\xff" + b"0" * 300_001).decode()}, "image_too_large"),
    ],
)
def test_bad_submissions_are_refused(changes, reason):
    response = post(body(**changes))
    assert (response.status_code, response.json()["error"]) == (422, reason)


def test_garbage_bodies_and_missing_database(monkeypatch):
    assert client.post("/api/products", content="not json").status_code == 422
    assert client.post("/api/products", content="[1,2]").status_code == 422
    assert client.post("/api/products", content="x" * (contrib.MAX_BODY_BYTES + 1)).status_code == 413
    monkeypatch.delenv("DATABASE_URL")
    assert post(body()).status_code == 503


def test_a_visitor_can_add_only_a_few_products_in_ten_minutes():
    codes = [ean_with_check(f"70380100{n:04d}") for n in range(7)]
    statuses = [post(body(ean=code)).status_code for code in codes]
    assert statuses[:6] == [201] * 6 and statuses[6] == 429


def test_the_image_is_served_as_jpeg(fresh):
    assert post(body()).status_code == 201
    image = client.get(f"/api/products/{EAN}/image")
    assert image.status_code == 200 and image.headers["content-type"] == "image/jpeg"
    assert image.content == JPEG
    assert client.get("/api/products/5901234123457/image").status_code == 404
    assert client.get("/api/products/abc/image").status_code == 404


def test_preflight_allows_the_browser():
    response = client.options("/api/products")
    assert response.status_code == 204 and response.headers["access-control-allow-origin"] == "*"


def test_helpers():
    assert contrib.additive_tags("sukker, E330, e 330, E150d, (E-471)") == ["en:e330", "en:e150d", "en:e471"]
    assert contrib.ingredient_count("a, b (c, d), e; f,") == 4


def family_token(secret, email="kjmersland@gmail.com", expires=None):
    payload = f"{email}|{int(expires if expires is not None else time.time() + 3600)}".encode()
    signature = hmac.new(secret.encode(), payload, hashlib.sha256).hexdigest()
    return base64.urlsafe_b64encode(payload).decode().rstrip("=") + "." + signature


def test_the_response_has_the_score_and_the_product_is_marked_as_contributed(fresh):
    response = post(body())
    assert response.status_code == 201
    saved = response.json()
    assert saved["source"] == "user-contributed" and saved["status"] == "preliminary"
    scan = client.get(f"/api/scan/{EAN}?lang=no&goal=clean").json()
    assert saved["score"] == scan["score"]
    assert scan["product"]["contributed"] == {"verifiedFamily": False, "preliminary": True}
    stored = client.get(f"/api/products/{EAN}")
    assert stored.status_code == 200 and stored.json()["product_name"] == "Havrekjeks"
    assert client.get("/api/products/5901234123457").status_code == 404


def test_only_a_valid_family_token_is_marked_verified_family(fresh, monkeypatch):
    monkeypatch.setenv("FAMILY_TOKEN_SECRET", "s3cret")
    good, other, expired = (ean_with_check(f"70380199{n:04d}") for n in range(3))
    assert post(body(ean=good, familyToken=family_token("s3cret"))).json()["source"] == "verified-family"
    assert post(body(ean=other, familyToken=family_token("wrong"))).json()["source"] == "user-contributed"
    assert post(body(ean=expired, familyToken=family_token("s3cret", expires=1))).json()["source"] == "user-contributed"
    monkeypatch.delenv("FAMILY_TOKEN_SECRET")
    assert not contrib.verify_family(family_token("s3cret"))
    assert not contrib.verify_family("garbage") and not contrib.verify_family(None)
