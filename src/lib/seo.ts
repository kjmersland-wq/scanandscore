import { queryOptions } from "@tanstack/react-query";
import { HTML_LANG, LANGS, type Lang } from "./i18n";
import { getRequestOrigin } from "./origin.functions";
import { languagePath } from "./paths";

/** Public address used in canonical, hreflang and share links, whatever host serves the page. */
export const BRAND_ORIGIN = "https://scanandscore.com";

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
  const { lang, path, title, description, image } = opts;
  const origin = BRAND_ORIGIN;
  const meta = [
    { title },
    { name: "description", content: description },
    { property: "og:title", content: title },
    { property: "og:description", content: description },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: image ? "summary_large_image" : "summary" },
    ...(image
      ? [
          { property: "og:image", content: image },
          { name: "twitter:image", content: image },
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
