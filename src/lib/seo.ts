import { queryOptions } from "@tanstack/react-query";
import { HTML_LANG, LANGS, t, type Lang } from "./i18n";
import { getRequestOrigin } from "./origin.functions";
import { languagePath } from "./paths";

/** Public address used in canonical, hreflang and share links, whatever host serves the page. */
// The bare domain redirects to www, so www is the one address that canonical, hreflang and the sitemap may name.
export const BRAND_ORIGIN = "https://www.scanandscore.com";

/** Share image per language: 1200×630 (1.91:1) works for Facebook, LinkedIn, X, WhatsApp, Slack, iMessage and Telegram. */
export const OG_IMAGE_SIZE = { width: 1200, height: 630 } as const;
const OG_LOCALE: Record<Lang, string> = { pl: "pl_PL", no: "nb_NO", de: "de_DE", en: "en_US" };
export const ogImagePath = (lang: Lang) => `/og/og-${lang}.jpg`;

/** JSON for a <script type="application/ld+json">: "<" is escaped so no product name can close the tag. */
export const toScript = (data: Record<string, unknown>) => ({
  type: "application/ld+json",
  children: JSON.stringify(data).replace(/</g, "\\u003c"),
});

export const originQueryOptions = queryOptions({
  queryKey: ["origin"],
  queryFn: () => (typeof window === "undefined" ? getRequestOrigin() : window.location.origin),
  staleTime: Infinity,
});

/** Title, description, share tags, canonical and hreflang alternates for a localized page. */
export function localizedHead(opts: {
  lang: Lang;
  /** Path after the language prefix, e.g. "" or "/compare". A function when it differs per language. */
  path: string | ((lang: Lang) => string);
  title: string;
  description: string;
  origin: string | undefined;
  image?: string | null;
  /** schema.org data for this page, written as JSON-LD. */
  jsonLd?: object[];
}) {
  const { lang, title, description } = opts;
  const pathFor = (l: Lang) => (typeof opts.path === "function" ? opts.path(l) : opts.path);
  const origin = BRAND_ORIGIN;
  // Pages without an image of their own (and products without a photo) share the branded card.
  const image = opts.image ?? `${origin}${ogImagePath(lang)}`;
  const branded = image === `${origin}${ogImagePath(lang)}`;
  const meta = [
    { title },
    { name: "description", content: description },
    { property: "og:title", content: title },
    { property: "og:description", content: description },
    { property: "og:type", content: "website" },
    { property: "og:site_name", content: "Scan & Score" },
    { property: "og:locale", content: OG_LOCALE[lang] },
    ...LANGS.filter((l) => l !== lang).map((l) => ({
      property: "og:locale:alternate",
      content: OG_LOCALE[l],
    })),
    { property: "og:url", content: `${origin}${languagePath(lang, pathFor(lang))}` },
    { name: "twitter:card", content: "summary_large_image" },
    { property: "og:image", content: image },
    { name: "twitter:image", content: image },
    ...(branded
      ? [
          { property: "og:image:type", content: "image/jpeg" },
          { property: "og:image:width", content: String(OG_IMAGE_SIZE.width) },
          { property: "og:image:height", content: String(OG_IMAGE_SIZE.height) },
          { property: "og:image:alt", content: t(lang, "og_alt") },
          { name: "twitter:image:alt", content: t(lang, "og_alt") },
        ]
      : []),
  ];
  const links = origin
    ? [
        { rel: "canonical", href: `${origin}${languagePath(lang, pathFor(lang))}` },
        ...LANGS.map((l) => ({ rel: "alternate", hrefLang: HTML_LANG[l], href: `${origin}${languagePath(l, pathFor(l))}` })),
        { rel: "alternate", hrefLang: "x-default", href: `${origin}${languagePath("en", pathFor("en"))}` },
      ]
    : [];
  const scripts = (opts.jsonLd ?? []).map((data) => toScript(data as Record<string, unknown>));
  return { meta, links, scripts };
}
