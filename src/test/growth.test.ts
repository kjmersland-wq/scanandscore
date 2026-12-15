import { afterEach, describe, expect, it, vi } from "vitest";
import { detectPlatform } from "@/components/InstallHint";
import { checkFilters } from "@/lib/filters";
import { toProduct } from "@/lib/off";
import { eanFromParam, productLink, productPath, slugify } from "@/lib/paths";
import { searchProducts } from "@/lib/product-search";
import { productHead } from "@/lib/product-route";
import { productData } from "@/lib/structured-data";

describe("product URLs", () => {
  it("makes a readable ASCII slug from names in all four languages", () => {
    expect(slugify("Havrekjeks Original 500 g")).toBe("havrekjeks-original-500-g");
    expect(slugify("Mąka żytnia Łódzka")).toBe("maka-zytnia-lodzka");
    expect(slugify("Müsli Früchte & Nüsse")).toBe("musli-fruchte-nusse");
    expect(slugify("Brød – Grovt!")).toBe("brod-grovt");
    expect(slugify("!!!")).toBe("");
    expect(slugify("x".repeat(200)).length).toBeLessThanOrEqual(60);
  });
  it("finds the barcode in a plain or slugged address", () => {
    expect(eanFromParam("7038010000119")).toBe("7038010000119");
    expect(eanFromParam("7038010000119-havrekjeks")).toBe("7038010000119");
    expect(eanFromParam("havrekjeks")).toBeNull();
    expect(eanFromParam("123")).toBeNull();
  });
  it("uses /produkt/ for no, pl and de and /product/ for English", () => {
    expect(productPath("no", "7038010000119", "Havrekjeks")).toBe(
      "/no/produkt/7038010000119-havrekjeks",
    );
    expect(productPath("pl", "5900000000008", "Ciastka")).toBe("/pl/produkt/5900000000008-ciastka");
    expect(productPath("de", "4000000000006", "Müsli")).toBe("/de/produkt/4000000000006-musli");
    expect(productPath("en", "7038010000119", "Oat biscuits")).toBe(
      "/product/7038010000119-oat-biscuits",
    );
    expect(productPath("en", "7038010000119")).toBe("/product/7038010000119");
  });
  it("builds links that carry the name", () => {
    expect(productLink("no", "7038010000119", "clean", "Havrekjeks").params).toEqual({
      lang: "no",
      ean: "7038010000119-havrekjeks",
    });
  });
  it("points canonical and every hreflang at the readable address of that language", () => {
    const head = productHead("no", {
      origin: "https://www.scanandscore.com",
      ean: "7038010000119",
      name: "Havrekjeks",
      brand: "Fjordland",
      image: null,
      score: 41,
      nova: 4,
      ingredients: "havre, sukker",
      additives: ["E471"],
    });
    const links = "links" in head ? head.links : [];
    expect(links.find((l) => l.rel === "canonical")?.href).toBe(
      "https://www.scanandscore.com/no/produkt/7038010000119-havrekjeks",
    );
    const alternates = links.filter((l) => l.rel === "alternate").map((l) => l.href);
    expect(alternates).toContain("https://www.scanandscore.com/product/7038010000119-havrekjeks");
    expect(alternates).toContain(
      "https://www.scanandscore.com/pl/produkt/7038010000119-havrekjeks",
    );
  });
  it("describes the product with score, NOVA, additives and ingredients", () => {
    const data = productData("de", {
      ean: "7038010000119",
      name: "Müsli",
      brand: "",
      image: null,
      score: 41,
      nova: 4,
      ingredients: "Hafer, Zucker",
      additives: ["E471"],
    }) as { url: string; additionalProperty: { name: string; value: unknown }[] };
    expect(data.url).toBe("https://www.scanandscore.com/de/produkt/7038010000119-musli");
    expect(data.additionalProperty.map((p) => p.name)).toEqual([
      "Scan & Score (0–100)",
      "NOVA",
      "Additives",
      "Ingredients",
    ]);
  });
});

describe("filters from Open Food Facts analysis", () => {
  const make = (over: Record<string, unknown>) =>
    toProduct("1", { product_name: "x", ingredients_text: "havre, vann", ...over });

  it("warns about NOVA 4 and leaves it unchecked without a NOVA group", () => {
    expect(checkFilters(make({ nova_group: 4 }), ["ultra"]).hits).toEqual(["ultra"]);
    expect(checkFilters(make({ nova_group: 1 }), ["ultra"]).hits).toEqual([]);
    expect(checkFilters(make({}), ["ultra"]).unchecked).toEqual(["ultra"]);
  });
  it("uses the vegan and vegetarian analysis, and says when it has none", () => {
    const vegan = make({ ingredients_analysis_tags: ["en:vegan", "en:vegetarian"] });
    const milk = make({ ingredients_analysis_tags: ["en:non-vegan", "en:vegetarian"] });
    const meat = make({ ingredients_analysis_tags: ["en:non-vegan", "en:non-vegetarian"] });
    const maybe = make({ ingredients_analysis_tags: ["en:maybe-vegan"] });
    expect(checkFilters(vegan, ["vegan", "vegetarian"]).hits).toEqual([]);
    expect(checkFilters(milk, ["vegan", "vegetarian"]).hits).toEqual(["vegan"]);
    expect(checkFilters(meat, ["vegan", "vegetarian"]).hits).toEqual(["vegan", "vegetarian"]);
    expect(checkFilters(maybe, ["vegan"]).hits).toEqual(["vegan"]);
    const none = checkFilters(make({}), ["vegan"]);
    expect(none).toEqual({ checked: false, hits: [], unchecked: ["vegan"] });
  });
  it("finds seed oils by name but not lecithin or plain oil", () => {
    const oils = (text: string) =>
      checkFilters(make({ ingredients_text: text }), ["seedoils"]).hits;
    expect(oils("Hvetemel, rapsolje, salt")).toEqual(["seedoils"]);
    expect(oils("Flour, sunflower oil, sugar")).toEqual(["seedoils"]);
    expect(oils("mąka, olej rzepakowy")).toEqual(["seedoils"]);
    expect(oils("Weizenmehl, Sonnenblumenöl")).toEqual(["seedoils"]);
    expect(oils("Flour, soya lecithin, olive oil, sunflower seeds")).toEqual([]);
  });
});

describe("install hint", () => {
  it("shows for phones only", () => {
    expect(detectPlatform("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)", 5)).toBe("ios");
    expect(detectPlatform("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", 5)).toBe("ios");
    expect(detectPlatform("Mozilla/5.0 (Linux; Android 14; Pixel 8)", 5)).toBe("android");
    expect(detectPlatform("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", 0)).toBeNull();
    expect(detectPlatform("Mozilla/5.0 (Windows NT 10.0; Win64; x64)", 0)).toBeNull();
  });
});

describe("product search", () => {
  afterEach(() => vi.unstubAllGlobals());
  const hit = (code: string, name: string) => ({
    code,
    product_name: name,
    brands: "Fjordland",
    ingredients_text: "havre",
    nutriments: { sugars_100g: 1 },
  });

  it("skips short queries without asking Open Food Facts", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    expect(await searchProducts("ha", "no", "clean")).toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("filters on the visitor's market and returns scored, de-duplicated, named products", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        products: [
          hit("7038010000119", "Havregryn"),
          hit("7038010000119", "Havregryn dublett"),
          hit("7038010000200", ""),
          { ...hit("abc", "Ugyldig kode") },
          hit("7038010000316", "Grov havregrøt"),
        ],
      }),
    });
    vi.stubGlobal("fetch", fetchMock);
    const results = await searchProducts("havre", "no", "clean");
    expect(results.map((r) => r.product.name)).toEqual(["Havregryn", "Grov havregrøt"]);
    expect(results.every((r) => r.score >= 0 && r.score <= 100)).toBe(true);
    const url = String(fetchMock.mock.calls[0]?.[0]);
    expect(url).toContain("search_terms=havre");
    expect(url).toContain("tag_0=norway");
  });
  it("throws when Open Food Facts is unavailable", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 503 }));
    await expect(searchProducts("havre", "en", "clean")).rejects.toThrow();
  });
});
