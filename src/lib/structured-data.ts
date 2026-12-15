// Structured data (schema.org JSON-LD) for search engines. Every fact here is also visible on the page.
import { HTML_LANG, t, type Lang, type TKey } from "./i18n";
import { languagePath, productSubPath } from "./paths";
import { PRO_PRICE } from "./pricing";
import { BRAND_ORIGIN } from "./seo";

type Json = Record<string, unknown>;

const abs = (lang: Lang, path = "") => `${BRAND_ORIGIN}${languagePath(lang, path)}`;

/** The brand, the site and the app, once per page of the home route. */
export function siteGraph(lang: Lang): Json {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${BRAND_ORIGIN}/#organization`,
        name: "Scan & Score",
        url: `${BRAND_ORIGIN}/`,
        logo: `${BRAND_ORIGIN}/icon-512.png`,
      },
      {
        "@type": "WebSite",
        "@id": `${BRAND_ORIGIN}/#website`,
        name: "Scan & Score",
        url: abs(lang),
        inLanguage: HTML_LANG[lang],
        publisher: { "@id": `${BRAND_ORIGIN}/#organization` },
      },
      {
        "@type": "WebApplication",
        "@id": `${abs(lang)}#app`,
        name: "Scan & Score",
        url: abs(lang),
        description: t(lang, "meta_description"),
        inLanguage: HTML_LANG[lang],
        applicationCategory: "HealthApplication",
        operatingSystem: "Any (web browser)",
        browserRequirements: "Requires JavaScript",
        publisher: { "@id": `${BRAND_ORIGIN}/#organization` },
        offers: [
          { "@type": "Offer", name: t(lang, "plan_free"), price: "0", priceCurrency: "EUR" },
          {
            "@type": "Offer",
            name: t(lang, "plan_pro"),
            price: PRO_PRICE[lang].replace(/[^\d.]/g, "") || "11",
            priceCurrency: "EUR",
          },
        ],
      },
    ],
  };
}

export function breadcrumbs(lang: Lang, trail: { name: string; path: string }[]): Json {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [{ name: "Scan & Score", path: "" }, ...trail].map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: abs(lang, item.path),
    })),
  };
}

export const FAQ_KEYS: [TKey, TKey][] = [
  ["faq_q1", "faq_a1"],
  ["faq_q2", "faq_a2"],
  ["faq_q3", "faq_a3"],
  ["faq_q4", "faq_a4"],
  ["faq_q5", "faq_a5"],
  ["faq_q6", "faq_a6"],
];

/** The same questions and answers the help page shows. */
export function faqPage(lang: Lang): Json {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    inLanguage: HTML_LANG[lang],
    mainEntity: FAQ_KEYS.map(([q, a]) => ({
      "@type": "Question",
      name: t(lang, q),
      acceptedAnswer: { "@type": "Answer", text: t(lang, a, { price: PRO_PRICE[lang] }) },
    })),
  };
}

export function productData(
  lang: Lang,
  product: {
    ean: string;
    name: string;
    brand: string;
    image: string | null;
    score?: number;
    nova?: number | null;
    ingredients?: string;
    additives?: string[];
  },
): Json {
  const property = (name: string, value: string | number) => ({
    "@type": "PropertyValue",
    name,
    value,
  });
  const extra = [
    ...(product.score !== undefined ? [property("Scan & Score (0–100)", product.score)] : []),
    ...(product.nova ? [property("NOVA", product.nova)] : []),
    ...(product.additives?.length ? [property("Additives", product.additives.join(", "))] : []),
    ...(product.ingredients ? [property("Ingredients", product.ingredients.slice(0, 600))] : []),
  ];
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    gtin: product.ean,
    ...(product.brand ? { brand: { "@type": "Brand", name: product.brand } } : {}),
    ...(product.image ? { image: product.image } : {}),
    description: t(lang, "seo_product_desc"),
    url: abs(lang, productSubPath(lang, product.ean, product.name)),
    ...(extra.length ? { additionalProperty: extra } : {}),
  };
}
