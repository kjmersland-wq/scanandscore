import { HTML_LANG, LANGS } from "./i18n";
import { languagePath } from "./paths";
import { BRAND_ORIGIN } from "./seo";

/** Pages that exist in every language. Product pages are not listed: there are millions and they are found through links and shares. */
export const SITEMAP_PATHS = ["", "/help", "/compare"] as const;

const escape = (value: string) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;");

/** sitemap.xml with hreflang alternates, so every language version is listed with all the others. */
export function buildSitemap(): string {
  const urls = SITEMAP_PATHS.flatMap((path) =>
    LANGS.map((lang) => {
      const alternates = [
        ...LANGS.map(
          (other) =>
            `    <xhtml:link rel="alternate" hreflang="${HTML_LANG[other]}" href="${escape(BRAND_ORIGIN + languagePath(other, path))}"/>`,
        ),
        `    <xhtml:link rel="alternate" hreflang="x-default" href="${escape(BRAND_ORIGIN + languagePath("en", path))}"/>`,
      ].join("\n");
      return `  <url>\n    <loc>${escape(BRAND_ORIGIN + languagePath(lang, path))}</loc>\n${alternates}\n  </url>`;
    }),
  ).join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls}\n</urlset>\n`;
}
