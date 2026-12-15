import { t, type Lang } from "./i18n";

/** "1 month", "3 months", "1 year": whole years when the days make whole years, otherwise months. */
export function formatDuration(lang: Lang, days: number): string {
  const years = days / 365;
  const [unit, n] =
    days >= 365 && Number.isInteger(years)
      ? (["year", years] as const)
      : (["month", Math.max(1, Math.round(days / 30))] as const);
  const rule = new Intl.PluralRules(lang).select(n);
  const form = rule === "one" ? "one" : rule === "few" ? "few" : "other";
  return t(lang, `dur_${unit}_${form}`, { n });
}

export function formatDate(lang: Lang, millis: number): string {
  return new Intl.DateTimeFormat(lang, { dateStyle: "long" }).format(new Date(millis));
}
