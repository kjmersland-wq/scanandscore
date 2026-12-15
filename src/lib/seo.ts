import { queryOptions } from "@tanstack/react-query";
import { HTML_LANG, LANGS, t, type Lang } from "./i18n";
import { getRequestOrigin } from "./origin.functions";
import { languagePath } from "./paths";

/** Public address used in canonical, hreflang and share links, whatever host serves the page. */
export const BRAND_ORIGIN = "https://scanandscore.com";

/** Share image per language: 1200×630 (1.91:1) works for Facebook, LinkedIn, X, WhatsApp, Slack, iMessage and Telegram. */
export const OG_IMAGE_SIZE = { width: 1200, height: 630 } as const;
const OG_LOCALE: Record<Lang, string> = { pl: "pl_PL", no: "nb_NO", de: "de_DE", en: "en_US" };
export const ogImagePath = (lang: Lang) => `/og/og-${lang}.jpg`;

export const originQueryOptions = queryOptions({
  queryKey: ["origin"],
  queryFn: () => (typeof window === "undefined" ? getRequestOrigin() : window.location.origin),
  staleTime: Infinity,
});

/** Title, description, share tags, canonical and hreflang alternates for a localized page. */
export function localizedHead(opts: {
  lang: Lang;
  /** Path after the language prefix, e.g. "" or "/compare". */
  path: string;
  title: string;
  description: string;
  origin: string | undefined;
  image?: string | null;
}) {
  const { lang, path, title, description } = opts;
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
        { rel: "canonical", href: `${origin}${languagePath(lang, path)}` },
        ...LANGS.map((l) => ({ rel: "alternate", hrefLang: HTML_LANG[l], href: `${origin}${languagePath(l, path)}` })),
        { rel: "alternate", hrefLang: "x-default", href: `${origin}${languagePath("en", path)}` },
      ]
    : [];
  return { meta, links };
}
