// How complete the data behind a score is. A score from a full ingredient list and nutrition
// table deserves more trust than one worked out from a few numbers.
import type { TKey } from "./i18n";
import type { Nutrients, Product } from "./scoring";

export type Confidence = "high" | "medium" | "low";
export type Missing = "ingredients" | "nutrition" | "nova";

export interface ConfidenceInfo {
  level: Confidence;
  missing: Missing[];
}

const NUTRIENT_KEYS = Object.keys({
  kcal: 0,
  sugar: 0,
  carbs: 0,
  salt: 0,
  satFat: 0,
  fiber: 0,
  protein: 0,
} satisfies Record<keyof Nutrients, 0>) as (keyof Nutrients)[];

/**
 * High: an ingredient list, at least 6 of the 7 nutrition values and a processing level.
 * Low: no ingredient list and little nutrition, or hardly any nutrition values at all.
 * Medium: everything in between.
 */
export function productConfidence(product: Product): ConfidenceInfo {
  const hasIngredients = product.ingredientsText.trim().length > 0;
  const known = NUTRIENT_KEYS.filter((key) => product.nutrients[key] !== null).length;
  const hasNova = product.nova !== null;

  const missing: Missing[] = [];
  if (!hasIngredients) missing.push("ingredients");
  if (known < 6) missing.push("nutrition");
  if (!hasNova) missing.push("nova");

  if (missing.length === 0) return { level: "high", missing };
  if ((!hasIngredients && known < 4) || known < 3) return { level: "low", missing };
  return { level: "medium", missing };
}

export const CONFIDENCE_LABEL: Record<Confidence, TKey> = {
  high: "conf_high",
  medium: "conf_medium",
  low: "conf_low",
};
export const CONFIDENCE_TEXT: Record<Confidence, TKey> = {
  high: "conf_high_d",
  medium: "conf_medium_d",
  low: "conf_low_d",
};
export const MISSING_LABEL: Record<Missing, TKey> = {
  ingredients: "conf_m_ingredients",
  nutrition: "conf_m_nutrition",
  nova: "conf_m_nova",
};
