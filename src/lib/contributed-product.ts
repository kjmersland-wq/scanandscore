// A product a visitor typed in or photographed. Same shape and rules as worker/contrib.py, so the
// preview score in the browser matches the score the API gives once the product is saved.
import { toProduct } from "./off";
import type { Product } from "./scoring";

export type NutrientKey = "kcal" | "sugar" | "carbs" | "salt" | "satFat" | "fiber" | "protein";

export const NUTRIENT_OFF_KEYS: Record<NutrientKey, string> = {
  kcal: "energy-kcal_100g",
  sugar: "sugars_100g",
  carbs: "carbohydrates_100g",
  salt: "salt_100g",
  satFat: "saturated-fat_100g",
  fiber: "fiber_100g",
  protein: "proteins_100g",
};

export interface ContributedFields {
  name: string;
  brand: string;
  ingredients: string;
  nutrients: Partial<Record<NutrientKey, number>>;
}

/** E numbers written in the ingredient list, as Open Food Facts tags (en:e330). */
export function additiveTags(ingredients: string): string[] {
  const tags = [
    ...ingredients.matchAll(/(?<![A-Za-z0-9])E[\s-]?(\d{3,4}[a-i]?)(?![A-Za-z0-9])/gi),
  ].map((m) => `en:e${(m[1] ?? "").toLowerCase()}`);
  return [...new Set(tags)];
}

/** Top-level ingredients: commas inside parentheses or brackets do not count. */
export function ingredientCount(ingredients: string): number {
  let depth = 0;
  let count = 0;
  let started = false;
  for (const char of ingredients) {
    if (char === "(" || char === "[") depth++;
    else if (char === ")" || char === "]") depth = Math.max(0, depth - 1);
    else if ((char === "," || char === ";") && depth === 0) {
      if (started) count++;
      started = false;
      continue;
    }
    if (!/\s/.test(char)) started = true;
  }
  return count + (started ? 1 : 0);
}

/** The product as the scoring engine reads it, for a live preview while the visitor edits. */
export function previewProduct(ean: string, fields: ContributedFields): Product {
  const nutriments: Record<string, number> = {};
  for (const [key, offKey] of Object.entries(NUTRIENT_OFF_KEYS)) {
    const value = fields.nutrients[key as NutrientKey];
    if (typeof value === "number" && Number.isFinite(value)) nutriments[offKey] = value;
  }
  const ingredients = fields.ingredients.trim();
  return toProduct(ean, {
    product_name: fields.name.trim(),
    brands: fields.brand.trim(),
    ingredients_text: ingredients,
    ingredients_n: ingredientCount(ingredients),
    additives_tags: additiveTags(ingredients),
    nutriments,
    x_contributed: { verifiedFamily: false, preliminary: true },
  });
}
