import { describe, expect, it } from "vitest";
import { LANGS, t } from "@/lib/i18n";
import { BRAND_ORIGIN, localizedHead, toScript } from "@/lib/seo";
import { buildSitemap } from "@/lib/sitemap";
import { breadcrumbs, FAQ_KEYS, faqPage, productData, siteGraph } from "@/lib/structured-data";

describe("one address per page", () => {
  it("names the www host, which is where the bare domain ends up", () => {
    expect(BRAND_ORIGIN).toBe("https://www.scanandscore.com");
  });
  it("sets canonical, og:url and every language alternate on that host", () => {
    const { links, meta } = localizedHead({
      lang: "no",
      path: "/help",
      title: "t",
      description: "d",
      origin: undefined,
    });
    expect(links.find((l) => l.rel === "canonical")?.href).toBe(
      "https://www.scanandscore.com/no/help",
    );
    expect(meta.find((m) => "property" in m && m.property === "og:url")).toMatchObject({
      content: "https://www.scanandscore.com/no/help",
    });
    const alternates = links
      .filter((l) => l.rel === "alternate")
      .map((l) => `${"hrefLang" in l ? l.hrefLang : ""} ${l.href}`);
    expect(alternates).toContain("nb https://www.scanandscore.com/no/help");
    expect(alternates).toContain("x-default https://www.scanandscore.com/help");
    expect(alternates).toHaveLength(LANGS.length + 1);
  });
});

describe("sitemap", () => {
  const xml = buildSitemap();
  it("lists every page in every language with its alternates", () => {
    expect((xml.match(/<url>/g) ?? []).length).toBe(3 * LANGS.length);
    for (const url of [
      "https://www.scanandscore.com/",
      "https://www.scanandscore.com/no",
      "https://www.scanandscore.com/pl/help",
      "https://www.scanandscore.com/de/compare",
    ]) {
      expect(xml).toContain(`<loc>${url}</loc>`);
    }
    expect(xml).toContain('hreflang="x-default"');
  });
});

describe("titles and descriptions", () => {
  it.each(LANGS)("%s keeps titles and descriptions a search result can show", (lang) => {
    for (const key of ["meta_title", "seo_help_title", "seo_compare_title"] as const) {
      expect(t(lang, key).length).toBeLessThanOrEqual(70);
    }
    for (const key of [
      "meta_description",
      "seo_help_desc",
      "seo_compare_desc",
      "seo_product_desc",
    ] as const) {
      const text = t(lang, key);
      expect(text.length).toBeGreaterThan(60);
      expect(text.length).toBeLessThanOrEqual(165);
    }
  });
});

describe("structured data", () => {
  it.each(LANGS)("%s: the site, FAQ and breadcrumbs are well formed", (lang) => {
    const graph = siteGraph(lang) as {
      "@graph": { "@type": string; offers?: { price: string }[] }[];
    };
    const app = graph["@graph"].find((node) => node["@type"] === "WebApplication");
    expect(app?.offers?.map((o) => o.price)).toEqual(["0", "11"]);
    const faq = faqPage(lang) as {
      mainEntity: { name: string; acceptedAnswer: { text: string } }[];
    };
    expect(faq.mainEntity).toHaveLength(FAQ_KEYS.length);
    expect(
      faq.mainEntity.every(
        (q) => q.name && q.acceptedAnswer.text && !q.acceptedAnswer.text.includes("{"),
      ),
    ).toBe(true);
    const crumbs = breadcrumbs(lang, [{ name: "Help", path: "/help" }]) as {
      itemListElement: { position: number; item: string }[];
    };
    expect(crumbs.itemListElement.map((i) => i.position)).toEqual([1, 2]);
    expect(crumbs.itemListElement[1]?.item.startsWith("https://www.scanandscore.com")).toBe(true);
  });
  it("describes a product with its barcode and keeps a hostile name from closing the script tag", () => {
    const data = productData("en", {
      ean: "7038010000119",
      name: "</script><b>x",
      brand: "",
      image: null,
    });
    expect(data).toMatchObject({ "@type": "Product", gtin: "7038010000119" });
    expect(toScript(data).children).not.toContain("</script>");
    expect(JSON.parse(toScript(data).children)).toMatchObject({ name: "</script><b>x" });
  });
});

describe("sitemap with products", () => {
  it("lists every product in all four languages with hreflang", async () => {
    const { buildSitemap } = await import("@/lib/sitemap");
    const { parseProductIndex } = await import("@/lib/product-index");
    const products = parseProductIndex({
      products: [
        { ean: "7038010069307", name: "Jarlsberg ost" },
        { ean: "x", name: "bad" },
      ],
    });
    expect(products).toHaveLength(1);
    const xml = buildSitemap(products);
    expect(xml).toContain("https://www.scanandscore.com/no/produkt/7038010069307-jarlsberg-ost");
    expect(xml).toContain("https://www.scanandscore.com/product/7038010069307-jarlsberg-ost");
    expect(xml.match(/<url>/g)).toHaveLength(16);
  });
});
