// Free-text product search against Open Food Facts, from the visitor's own browser. Results are
// scored here with the same engine as a scan, so the list shows the number you will get.
import { OFF_FIELDS, toProduct } from "./off";
import type { Lang } from "./i18n";
import { scoreProduct, type Goal, type ScanResult } from "./scoring";

const COUNTRY: Partial<Record<Lang, string>> = { no: "norway", pl: "poland", de: "germany" };
export const MIN_QUERY = 3;
const SHOWN = 8;

export class SearchUnavailable extends Error {}

/** Popular matches first, from the visitor's market when the language names one. */
export async function searchProducts(
  query: string,
  lang: Lang,
  goal: Goal,
  signal?: AbortSignal,
): Promise<ScanResult[]> {
  const terms = query.trim();
  if (terms.length < MIN_QUERY) return [];
  const params = new URLSearchParams({
    search_terms: terms,
    search_simple: "1",
    action: "process",
    json: "1",
    page_size: "20",
    sort_by: "unique_scans_n",
    fields: OFF_FIELDS,
  });
  const country = COUNTRY[lang];
  if (country) {
    params.set("tagtype_0", "countries");
    params.set("tag_contains_0", "contains");
    params.set("tag_0", country);
  }
  const init: RequestInit = signal ? { signal } : {};
  const response = await fetch(`https://world.openfoodfacts.org/cgi/search.pl?${params}`, init);
  if (!response.ok) throw new SearchUnavailable(`Open Food Facts answered ${response.status}`);
  const body = (await response.json()) as { products?: Record<string, unknown>[] };
  const seen = new Set<string>();
  const results: ScanResult[] = [];
  for (const raw of body.products ?? []) {
    const code = typeof raw["code"] === "string" ? raw["code"] : "";
    if (!/^\d{8,14}$/.test(code) || seen.has(code)) continue;
    const product = toProduct(code, raw);
    if (product.name === code) continue; // no name: nothing to show
    seen.add(code);
    results.push(scoreProduct(product, goal, lang));
    if (results.length === SHOWN) break;
  }
  return results;
}
