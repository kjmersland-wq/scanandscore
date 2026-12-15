import { queryOptions } from "@tanstack/react-query";
import type { Lang } from "./i18n";
import { reportScan } from "./collect";
import { fetchContributedProduct } from "./contribute";
import { fetchOffProduct } from "./off";
import { scoreProduct, type Goal, type Product, type ScanResult } from "./scoring";
import { cacheProduct, getCachedProduct } from "./storage";

// Set VITE_SCAN_API_URL to the scoring backend's origin to use GET /api/scan/{ean}?lang=&goal=
// instead of the in-app engine. The backend must return a ScanResult.
const API_BASE = (import.meta.env["VITE_SCAN_API_URL"] as string | undefined)?.replace(/\/$/, "");

async function loadProduct(ean: string): Promise<Product | null> {
  const cached = getCachedProduct(ean);
  // Products that visitors added to our own database come first.
  const contributed = await fetchContributedProduct(ean);
  if (contributed) {
    cacheProduct(contributed);
    return contributed;
  }
  try {
    const product = await fetchOffProduct(ean);
    if (product) cacheProduct(product);
    return product;
  } catch (error) {
    // Offline or the database is down: fall back to what this device already has.
    if (cached) return cached;
    throw error;
  }
}

/** Resolves to null when the product is unknown. */
export async function getScan(ean: string, lang: Lang, goal: Goal): Promise<ScanResult | null> {
  if (API_BASE) {
    const response = await fetch(`${API_BASE}/api/scan/${ean}?lang=${lang}&goal=${goal}`).catch(
      () => null,
    );
    if (response?.status === 404) return null;
    if (response?.ok) return (await response.json()) as ScanResult;
    // Rate limited, failing or unreachable: look the product up from this visitor's own address
    // and score it with the in-app engine, which gives the same result.
    if (response && response.status < 500 && response.status !== 429) {
      throw new Error(`Scan API responded ${response.status}`);
    }
  }
  const product = await loadProduct(ean);
  if (!product) return null;
  const result = scoreProduct(product, goal, lang);
  reportScan(result);
  return result;
}

export const scanQueryOptions = (ean: string, lang: Lang, goal: Goal) =>
  queryOptions({
    queryKey: ["scan", ean, lang, goal],
    queryFn: () => getScan(ean, lang, goal),
    staleTime: 5 * 60_000,
    retry: false,
  });
