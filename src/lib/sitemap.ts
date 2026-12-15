import { HTML_LANG, LANGS, type Lang } from "./i18n";
import { languagePath, productSubPath } from "./paths";
import type { IndexedProduct } from "./product-index";
import { BRAND_ORIGIN } from "./seo";

/** Pages that exist in every language. Products come from the scoring API (see product-index.ts). */
export const SITEMAP_PATHS = ["", "/help", "/compare"] as const;

const escape = (value: string) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;");

/** sitemap.xml with hreflang alternates, so every language version is listed with all the others. */
export function buildSitemap(products: IndexedProduct[] = []): string {
  const pages = [
    ...SITEMAP_PATHS.map((path) => (lang: Lang) => languagePath(lang, path)),
    ...products.map(
      ({ ean, name }) =>
        (lang: Lang) =>
          languagePath(lang, productSubPath(lang, ean, name)),
    ),
  ];
  const urls = pages
    .flatMap((pathFor) =>
      LANGS.map((lang) => {
        const alternates = [
          ...LANGS.map(
            (other) =>
              `    <xhtml:link rel="alternate" hreflang="${HTML_LANG[other]}" href="${escape(BRAND_ORIGIN + pathFor(other))}"/>`,
          ),
          `    <xhtml:link rel="alternate" hreflang="x-default" href="${escape(BRAND_ORIGIN + pathFor("en"))}"/>`,
        ].join("\n");
        return `  <url>\n    <loc>${escape(BRAND_ORIGIN + pathFor(lang))}</loc>\n${alternates}\n  </url>`;
      }),
    )
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls}\n</urlset>\n`;
}
