import { describe, expect, it } from "vitest";
import { pickAlternatives, whyBetter, MIN_GAIN } from "@/lib/alternatives";
import { productConfidence } from "@/lib/confidence";
import { LANGS, t } from "@/lib/i18n";
import { toProduct } from "@/lib/off";
import { proCheckoutUrl } from "@/lib/pricing";
import { scoreProduct } from "@/lib/scoring";

const FULL = {
  "energy-kcal_100g": 120,
  sugars_100g: 2,
  carbohydrates_100g: 14,
  salt_100g: 0.2,
  "saturated-fat_100g": 0.5,
  fiber_100g: 6,
  proteins_100g: 9,
};
const make = (code: string, over: Record<string, unknown> = {}) =>
  toProduct(code, {
    product_name: `Vare ${code}`,
    ingredients_text: "havre, vann",
    ingredients_n: 2,
    nova_group: 1,
    nutriments: FULL,
    categories_tags: ["en:breakfast-cereals"],
    ...over,
  });

describe("product confidence", () => {
  it("is high with ingredients, nutrition and a NOVA group", () => {
    expect(productConfidence(make("1"))).toEqual({ level: "high", missing: [] });
  });
  it("is medium when something is missing, and says what", () => {
    const info = productConfidence(make("2", { nova_group: undefined }));
    expect(info).toEqual({ level: "medium", missing: ["nova"] });
    expect(productConfidence(make("3", { ingredients_text: "" })).level).toBe("medium");
  });
  it("is low when the important data is missing", () => {
    const bare = make("4", { ingredients_text: "", nova_group: undefined, nutriments: {} });
    expect(productConfidence(bare)).toEqual({
      level: "low",
      missing: ["ingredients", "nutrition", "nova"],
    });
    expect(productConfidence(make("5", { nutriments: { sugars_100g: 3 } })).level).toBe("low");
  });
});

describe("better alternatives", () => {
  const sweet = scoreProduct(
    make("100", {
      product_name: "Søt frokostblanding",
      nova_group: 4,
      additives_tags: ["en:e150d", "en:e330"],
      nutriments: { ...FULL, sugars_100g: 30, fiber_100g: 2 },
    }),
    "clean",
    "no",
  );
  const good = make("200", { product_name: "Havregryn" });

  it("keeps clearly better products with full data and says why", () => {
    const found = pickAlternatives(sweet, [good], "clean", "no");
    expect(found).toHaveLength(1);
    expect(found[0]?.gain).toBeGreaterThanOrEqual(MIN_GAIN);
    expect(found[0]?.reasons.length).toBeGreaterThan(0);
    expect(found[0]?.reasons.length).toBeLessThanOrEqual(2);
  });
  it("skips the product itself, look-alikes by name, incomplete data and small gains", () => {
    const itself = make("100", { product_name: "Søt frokostblanding" });
    const sameName = make("201", { product_name: "søt frokostblanding" });
    const incomplete = make("202", { product_name: "Mangler", nutriments: { sugars_100g: 1 } });
    const similar = make("203", {
      product_name: "Nesten lik",
      nova_group: 4,
      additives_tags: ["en:e150d", "en:e330"],
      nutriments: { ...FULL, sugars_100g: 28, fiber_100g: 2 },
    });
    expect(pickAlternatives(sweet, [itself, sameName, incomplete, similar], "clean", "no")).toEqual(
      [],
    );
  });
  it("shows at most three, best first", () => {
    const many = ["a", "b", "c", "d", "e"].map((code, i) =>
      make(code, { product_name: `Alt ${code}`, nutriments: { ...FULL, sugars_100g: 1 + i } }),
    );
    const found = pickAlternatives(sweet, many, "clean", "en");
    expect(found).toHaveLength(3);
    const scores = found.map((a) => a.result.score);
    expect(scores).toEqual([...scores].sort((x, y) => y - x));
  });
  it("names the biggest differences, with a fallback", () => {
    const reasons = whyBetter(sweet, scoreProduct(good, "clean", "no")).map((r) => r.key);
    expect(reasons).toEqual(["alt_why_nova", "alt_why_additives"]);
    const same = scoreProduct(good, "clean", "no");
    expect(whyBetter(same, same).map((r) => r.key)).toEqual(["alt_why_generic"]);
  });
});

describe("every language gets the same Pro purchase and texts", () => {
  it("links to the same Polar checkout and tags the buyer's language", () => {
    const urls = LANGS.map((lang) => proCheckoutUrl(lang));
    expect(new Set(urls.map((u) => u.split("?")[0])).size).toBe(1);
    expect(urls.every((u) => u.startsWith("https://buy.polar.sh/"))).toBe(true);
    expect(urls.map((u) => u.split("reference_id=")[1])).toEqual([...LANGS]);
  });
  it.each(LANGS)("%s: the new texts exist and fill in their values", (lang) => {
    for (const level of [1, 2, 3, 4])
      expect(t(lang, `nova_explain_${level}` as never)).not.toBe("");
    expect(t(lang, "alt_why_sugar", { a: 2, b: 9 })).toMatch(/2.*9/);
    expect(t(lang, "alt_points", { n: 12 })).toContain("12");
    expect(t(lang, "conf_missing", { list: "x" })).toContain("x");
  });
});
