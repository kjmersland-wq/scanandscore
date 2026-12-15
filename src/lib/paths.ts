import type { Lang } from "./i18n";
import { goalSearch, type Goal } from "./scoring";

/** English is unprefixed; the other languages keep their own URL segment. */
export function languagePath(lang: Lang, path = ""): string {
  return lang === "en" ? path || "/" : `/${lang}${path}`;
}

export function homeLink(lang: Lang) {
  return lang === "en"
    ? { to: "/" as const }
    : { to: "/$lang" as const, params: { lang } };
}

export function compareLink(lang: Lang) {
  return lang === "en"
    ? { to: "/compare" as const }
    : { to: "/$lang/compare" as const, params: { lang } };
}

export function helpLink(lang: Lang) {
  return lang === "en"
    ? { to: "/help" as const }
    : { to: "/$lang/help" as const, params: { lang } };
}

/** The URL word for "product": the same in Norwegian, Polish and German, English keeps its own. */
export const PRODUCT_SEGMENT: Record<Lang, string> = {
  en: "product",
  no: "produkt",
  pl: "produkt",
  de: "produkt",
};

const SLUG_MAX = 60;

/** "Havrekjeks Original 500 g" -> "havrekjeks-original-500-g". Plain ASCII, so links survive chats. */
export function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/ł/g, "l")
    .replace(/ø/g, "o")
    .replace(/æ/g, "ae")
    .replace(/ß/g, "ss")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, SLUG_MAX)
    .replace(/-+$/g, "");
}

/** The barcode at the start of a product URL segment: "5900123456789-name" or just the barcode. */
export function eanFromParam(param: string): string | null {
  return /^\d{8,14}(?=$|-)/.exec(param)?.[0] ?? null;
}

/** Path after the language prefix: /produkt/5900123456789-havrekjeks. */
export function productSubPath(lang: Lang, ean: string, name?: string): string {
  const slug = name ? slugify(name) : "";
  return `/${PRODUCT_SEGMENT[lang]}/${ean}${slug ? `-${slug}` : ""}`;
}

export const productPath = (lang: Lang, ean: string, name?: string) =>
  languagePath(lang, productSubPath(lang, ean, name));

/** `name` gives the clean, readable URL; without it the link is just the barcode. */
export function productLink(lang: Lang, ean: string, goal: Goal, name?: string) {
  const slugged = name ? `${ean}${slugify(name) ? `-${slugify(name)}` : ""}` : ean;
  return lang === "en"
    ? { to: "/product/$ean" as const, params: { ean: slugged }, search: goalSearch(goal) }
    : {
        to: "/$lang/produkt/$ean" as const,
        params: { lang, ean: slugged },
        search: goalSearch(goal),
      };
}
