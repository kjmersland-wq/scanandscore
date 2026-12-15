// "Better alternatives": similar products from Open Food Facts that score higher, scored here
// with the same engine as the product on screen. Simple on purpose: one category, a few results.
import { productConfidence } from "./confidence";
import type { Lang, TKey } from "./i18n";
import { toProduct, OFF_FIELDS } from "./off";
import { scoreProduct, type Goal, type Product, type ScanResult } from "./scoring";

/** Below this score the product gets suggestions. */
export const ALTERNATIVES_BELOW = 60;
/** An alternative must beat the product by this many points, and reach MIN_SCORE. */
export const MIN_GAIN = 10;
export const MIN_SCORE = 55;
/** The aim: alternatives that reach this score. Used alone when there are any, so a 72 beats a 58. */
export const TARGET_SCORE = 70;
const MAX_SHOWN = 3;
const COUNTRY: Partial<Record<Lang, string>> = {
  no: "en:norway",
  pl: "en:poland",
  de: "en:germany",
};

export interface Reason {
  key: TKey;
  vars: Record<string, string | number>;
}
export interface Alternative {
  result: ScanResult;
  gain: number;
  reasons: Reason[];
}

const r1 = (n: number) => Math.round(n * 10) / 10;

/** Up to two short reasons why `better` beats `current`, biggest differences first. */
export function whyBetter(current: ScanResult, better: ScanResult): Reason[] {
  const a = current.product;
  const b = better.product;
  const reasons: Reason[] = [];
  if (a.nova !== null && b.nova !== null && b.nova < a.nova)
    reasons.push({ key: "alt_why_nova", vars: { a: b.nova, b: a.nova } });
  if (better.additives.length < current.additives.length)
    reasons.push({
      key: "alt_why_additives",
      vars: { a: better.additives.length, b: current.additives.length },
    });
  const less = (key: "sugar" | "salt" | "satFat", gap: number, text: TKey) => {
    const [x, y] = [b.nutrients[key], a.nutrients[key]];
    if (x !== null && y !== null && y - x >= gap)
      reasons.push({ key: text, vars: { a: r1(x), b: r1(y) } });
  };
  less("sugar", 3, "alt_why_sugar");
  less("salt", 0.3, "alt_why_salt");
  less("satFat", 2, "alt_why_satfat");
  const [fx, fy] = [b.nutrients.fiber, a.nutrients.fiber];
  if (fx !== null && fy !== null && fx - fy >= 2)
    reasons.push({ key: "alt_why_fiber", vars: { a: r1(fx), b: r1(fy) } });
  return reasons.length > 0 ? reasons.slice(0, 2) : [{ key: "alt_why_generic", vars: {} }];
}

/** Scores the candidates and keeps the clearly better ones with complete data. */
export function pickAlternatives(
  current: ScanResult,
  candidates: Product[],
  goal: Goal,
  lang: Lang,
): Alternative[] {
  const seen = new Set<string>([current.product.ean, current.product.name.toLowerCase()]);
  const picked: Alternative[] = [];
  for (const product of candidates) {
    if (seen.has(product.ean) || seen.has(product.name.toLowerCase())) continue;
    // Only suggest what we can stand behind: full data, a real name.
    if (productConfidence(product).level !== "high" || product.name === product.ean) continue;
    const result = scoreProduct(product, goal, lang);
    const gain = result.score - current.score;
    if (gain < MIN_GAIN || result.score < MIN_SCORE) continue;
    seen.add(product.ean);
    seen.add(product.name.toLowerCase());
    picked.push({ result, gain, reasons: whyBetter(current, result) });
  }
  const ranked = picked.sort((x, y) => y.result.score - x.result.score);
  const onTarget = ranked.filter((a) => a.result.score >= TARGET_SCORE);
  return (onTarget.length > 0 ? onTarget : ranked).slice(0, MAX_SHOWN);
}

async function search(tag: string, country: string | undefined): Promise<Product[]> {
  const params = new URLSearchParams({
    categories_tags: tag,
    fields: OFF_FIELDS,
    page_size: "40",
    sort_by: "unique_scans_n",
  });
  if (country) params.set("countries_tags", country);
  const response = await fetch(`https://world.openfoodfacts.org/api/v2/search?${params}`);
  if (!response.ok) return [];
  const body = (await response.json()) as { products?: Record<string, unknown>[] };
  return (body.products ?? []).flatMap((raw) => {
    const code = typeof raw["code"] === "string" ? raw["code"] : "";
    return code ? [toProduct(code, raw)] : [];
  });
}

/**
 * Popular products from the product's most specific category (then the one above it), from the
 * visitor's country first. Never throws: no suggestions is a fine answer.
 */
export async function findAlternatives(
  current: ScanResult,
  goal: Goal,
  lang: Lang,
): Promise<Alternative[]> {
  const tags = current.product.categories
    .filter((tag) => tag.startsWith("en:"))
    .slice(-2)
    .reverse();
  for (const tag of tags) {
    try {
      const found = pickAlternatives(current, await search(tag, COUNTRY[lang]), goal, lang);
      if (found.length > 0) return found;
    } catch {
      return [];
    }
  }
  return [];
}
