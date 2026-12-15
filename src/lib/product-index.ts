// Products worth listing in sitemap.xml: the ones the scoring API has seen. Reading it must never
// break the sitemap, so any failure gives an empty list and the sitemap lists the fixed pages only.
export type IndexedProduct = { ean: string; name: string };

const API_BASE = (import.meta.env["VITE_SCAN_API_URL"] as string | undefined)?.replace(/\/$/, "");

export function parseProductIndex(body: unknown): IndexedProduct[] {
  const list = (body as { products?: unknown } | null)?.products;
  if (!Array.isArray(list)) return [];
  return list.flatMap((item) => {
    const { ean, name } = (item ?? {}) as { ean?: unknown; name?: unknown };
    return typeof ean === "string" && /^\d{8,14}$/.test(ean) && typeof name === "string"
      ? [{ ean, name }]
      : [];
  });
}

export async function fetchProductIndex(timeoutMs = 3000): Promise<IndexedProduct[]> {
  if (!API_BASE) return [];
  try {
    const response = await fetch(`${API_BASE}/api/products-index`, {
      signal: AbortSignal.timeout(timeoutMs),
    });
    return response.ok ? parseProductIndex(await response.json()) : [];
  } catch {
    return [];
  }
}
