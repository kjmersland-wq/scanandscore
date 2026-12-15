// Open Food Facts lookup (free, open data). Returns the trimmed Product the scoring engine needs.
import type { Product } from "./scoring";

export const OFF_FIELDS = [
  "code", "product_name", "generic_name", "brands", "quantity", "nova_group", "additives_tags",
  "categories_tags", "ingredients_n", "image_front_small_url", "image_front_url", "nutriments",
  "ingredients_text", "ingredients_text_pl", "ingredients_text_nb", "ingredients_text_no",
  "ingredients_text_de", "ingredients_text_en", "ingredients_analysis_tags",
].join(",");

type Json = Record<string, unknown>;

const str = (value: unknown) => (typeof value === "string" ? value.trim() : "");
const num = (value: unknown) => {
  const n = typeof value === "string" ? Number(value) : value;
  return typeof n === "number" && Number.isFinite(n) ? n : null;
};
const strings = (value: unknown) =>
  Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : [];

export function toProduct(ean: string, raw: Json): Product {
  const nutriments = (raw["nutriments"] ?? {}) as Json;
  const nova = num(raw["nova_group"]);
  const flags = raw["x_contributed"];
  const contributed =
    typeof flags === "object" && flags !== null
      ? {
          verifiedFamily: (flags as Json)["verifiedFamily"] === true,
          preliminary: (flags as Json)["preliminary"] !== false,
        }
      : null;
  const texts = new Set(
    ["ingredients_text", "ingredients_text_pl", "ingredients_text_nb", "ingredients_text_no", "ingredients_text_de", "ingredients_text_en"]
      .map((key) => str(raw[key]))
      .filter(Boolean),
  );
  return {
    ean,
    name: str(raw["product_name"]) || str(raw["generic_name"]) || ean,
    brand: str(raw["brands"]).split(",")[0]?.trim() ?? "",
    image: str(raw["image_front_small_url"]) || str(raw["image_front_url"]) || null,
    quantity: str(raw["quantity"]),
    nova: nova === 1 || nova === 2 || nova === 3 || nova === 4 ? nova : null,
    categories: strings(raw["categories_tags"]),
    nutrients: {
      kcal: num(nutriments["energy-kcal_100g"]),
      sugar: num(nutriments["sugars_100g"]),
      carbs: num(nutriments["carbohydrates_100g"]),
      salt: num(nutriments["salt_100g"]),
      satFat: num(nutriments["saturated-fat_100g"]),
      fiber: num(nutriments["fiber_100g"]),
      protein: num(nutriments["proteins_100g"]),
    },
    additiveTags: strings(raw["additives_tags"]),
    ingredientsText: [...texts].join(" | "),
    ingredientsCount: num(raw["ingredients_n"]),
    analysisTags: strings(raw["ingredients_analysis_tags"]),
    ...(contributed ? { contributed } : {}),
  };
}

/** Returns null when the product is not in the database; throws on network failure. */
export async function fetchOffProduct(ean: string): Promise<Product | null> {
  const url = `https://world.openfoodfacts.org/api/v2/product/${ean}.json?fields=${OFF_FIELDS}`;
  // Browsers forbid setting User-Agent; Open Food Facts asks server callers to identify themselves.
  const init: RequestInit =
    typeof window === "undefined" ? { headers: { "User-Agent": "Scan & Score/0.1 (web app)" } } : {};
  const response = await fetch(url, init);
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Open Food Facts responded ${response.status}`);
  const body = (await response.json()) as Json;
  const raw = body["product"];
  if (body["status"] !== 1 || typeof raw !== "object" || raw === null) return null;
  return toProduct(ean, raw as Json);
}
