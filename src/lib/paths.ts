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

export function productLink(lang: Lang, ean: string, goal: Goal) {
  return lang === "en"
    ? { to: "/product/$ean" as const, params: { ean }, search: goalSearch(goal) }
    : { to: "/$lang/product/$ean" as const, params: { lang, ean }, search: goalSearch(goal) };
}