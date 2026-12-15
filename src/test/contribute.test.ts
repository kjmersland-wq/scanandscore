import { describe, expect, it } from "vitest";
import { parseExtraction } from "@/lib/contribute.functions";

describe("parseExtraction", () => {
  it("reads the JSON even when the model wraps it in text or a code fence", () => {
    const reply =
      'Here you go:\n```json\n{"name":" Havrekjeks ","brand":"Fjordland","ingredients":"Havre (62 %), salt, E330","nutrients":{"kcal":410,"sugar":3.236,"salt":1.1}}\n```';
    expect(parseExtraction(reply)).toEqual({
      name: "Havrekjeks",
      brand: "Fjordland",
      ingredients: "Havre (62 %), salt, E330",
      nutrients: {
        kcal: 410,
        sugar: 3.24,
        carbs: null,
        salt: 1.1,
        satFat: null,
        fiber: null,
        protein: null,
      },
    });
  });

  it("drops numbers that cannot be right and keeps missing text empty", () => {
    const product = parseExtraction(
      '{"name":7,"nutrients":{"kcal":5000,"sugar":-2,"salt":"1,1","protein":12}}',
    );
    expect(product?.name).toBe("");
    expect(product?.brand).toBe("");
    expect(product?.nutrients).toEqual({
      kcal: null,
      sugar: null,
      carbs: null,
      salt: null,
      satFat: null,
      fiber: null,
      protein: 12,
    });
  });

  it("returns null when there is no JSON object", () => {
    expect(parseExtraction("I cannot read these photos.")).toBeNull();
    expect(parseExtraction("{broken")).toBeNull();
    expect(parseExtraction("[1,2]")).toBeNull();
  });

  it("limits the length of every text", () => {
    const product = parseExtraction(
      JSON.stringify({
        name: "n".repeat(500),
        brand: "b".repeat(500),
        ingredients: "i".repeat(9000),
      }),
    );
    expect([product?.name.length, product?.brand.length, product?.ingredients.length]).toEqual([
      120, 80, 4000,
    ]);
  });
});

import { additiveTags, ingredientCount, previewProduct } from "@/lib/contributed-product";

describe("contributed product preview", () => {
  // The same cases are asserted in worker/tests/test_contributions.py: both engines must agree.
  it("finds E numbers and counts top-level ingredients like the API does", () => {
    expect(additiveTags("sukker, E330, e 330, E150d, (E-471)")).toEqual([
      "en:e330",
      "en:e150d",
      "en:e471",
    ]);
    expect(ingredientCount("a, b (c, d), e; f,")).toBe(4);
  });

  it("builds a scorable product marked as contributed and preliminary", () => {
    const product = previewProduct("7038010000119", {
      name: " Havrekjeks ",
      brand: "Fjordland",
      ingredients: "Havre (62 %), hvete, sukker, salt, E330, E 471.",
      nutrients: { kcal: 410, sugar: 3.2 },
    });
    expect(product).toMatchObject({
      name: "Havrekjeks",
      brand: "Fjordland",
      ingredientsCount: 6,
      additiveTags: ["en:e330", "en:e471"],
      nutrients: { kcal: 410, sugar: 3.2, salt: null },
      contributed: { verifiedFamily: false, preliminary: true },
    });
  });
});
