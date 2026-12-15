import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { GRADE_CHIP } from "@/lib/grade";
import { ALTERNATIVES_BELOW, findAlternatives } from "@/lib/alternatives";
import {
  CONFIDENCE_LABEL,
  CONFIDENCE_TEXT,
  MISSING_LABEL,
  productConfidence,
  type Confidence,
} from "@/lib/confidence";
import { t, type Lang } from "@/lib/i18n";
import { productLink } from "@/lib/paths";
import { useHasPro } from "@/lib/pro";
import { toggleShelf, useShelf } from "@/lib/storage";
import type { Goal, Grade, ScanResult } from "@/lib/scoring";
import { cn } from "@/lib/utils";

const NOVA_GRADE: Record<1 | 2 | 3 | 4, Grade> = { 1: "great", 2: "great", 3: "limit", 4: "avoid" };
const CONFIDENCE_GRADE: Record<Confidence, Grade> = {
  high: "great",
  medium: "limit",
  low: "avoid",
};

/** NOVA 1–4 with a short explanation, and how complete the data behind the score is. */
export function NovaConfidence({ lang, data }: { lang: Lang; data: ScanResult }) {
  const nova = data.product.nova;
  const confidence = productConfidence(data.product);
  return (
    <section className="grid gap-4 sm:grid-cols-2" data-testid="insights">
      <div className="label-box p-4" data-testid="nova-card">
        <h2 className="font-mono text-xs font-semibold uppercase">{t(lang, "nova_title")}</h2>
        <ol className="mt-3 grid grid-cols-4 gap-1.5" aria-hidden="true">
          {([1, 2, 3, 4] as const).map((level) => (
            <li
              key={level}
              className={cn(
                "rounded-sm py-1.5 text-center font-mono text-lg font-semibold",
                level === nova ? GRADE_CHIP[NOVA_GRADE[level]] : "bg-muted text-muted-foreground",
              )}
            >
              {level}
            </li>
          ))}
        </ol>
        <p className="mt-1 font-mono text-[11px] text-muted-foreground">{t(lang, "nova_scale")}</p>
        <p className="mt-3 font-bold" data-testid="nova-value">
          {nova === null ? t(lang, "unknown") : `NOVA ${nova} · ${t(lang, `nova_${nova}`)}`}
        </p>
        <p className="mt-0.5 text-sm leading-snug text-muted-foreground">
          {nova === null ? t(lang, "nova_unknown_explain") : t(lang, `nova_explain_${nova}`)}
        </p>
      </div>

      <div className="label-box p-4" data-testid="confidence-card">
        <h2 className="font-mono text-xs font-semibold uppercase">{t(lang, "conf_title")}</h2>
        <p
          data-testid="confidence"
          data-level={confidence.level}
          className={cn(
            "mt-3 inline-block rounded-sm px-3 py-1.5 text-lg font-extrabold",
            GRADE_CHIP[CONFIDENCE_GRADE[confidence.level]],
          )}
        >
          {t(lang, CONFIDENCE_LABEL[confidence.level])}
        </p>
        <p className="mt-2 text-sm leading-snug text-muted-foreground">
          {t(lang, CONFIDENCE_TEXT[confidence.level])}
        </p>
        {confidence.missing.length > 0 && (
          <p className="mt-1 text-sm font-semibold">
            {t(lang, "conf_missing", {
              list: confidence.missing.map((m) => t(lang, MISSING_LABEL[m])).join(", "),
            })}
          </p>
        )}
      </div>
    </section>
  );
}

/** Up to three clearly better products from the same category, shown when the score is low. */
export function Alternatives({ lang, data, goal }: { lang: Lang; data: ScanResult; goal: Goal }) {
  const wanted = data.score < ALTERNATIVES_BELOW && data.product.categories.length > 0;
  const { data: found, isPending } = useQuery({
    queryKey: ["alternatives", data.product.ean, lang, goal],
    queryFn: () => findAlternatives(data, goal, lang),
    enabled: wanted,
    staleTime: 60 * 60_000,
    retry: false,
  });
  const hasPro = useHasPro();
  const shelf = useShelf();
  if (!wanted || (!isPending && (!found || found.length === 0))) return null;

  return (
    <section data-testid="alternatives" aria-labelledby="alt-title">
      <h2 id="alt-title" className="label-title text-2xl">
        {t(lang, "alt_title")}
      </h2>
      <p className="mb-3 mt-1 text-muted-foreground">
        {isPending ? t(lang, "alt_loading") : t(lang, "alt_intro")}
      </p>
      <ul className="divide-y-2 divide-border rounded-md border-2 border-rule bg-card">
        {(found ?? []).map(({ result, gain, reasons }) => (
          <li key={result.product.ean}>
            <Link
              {...productLink(lang, result.product.ean, goal, result.product.name)}
              className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 p-3 transition-colors hover:bg-secondary focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
            >
              <span className="flex size-12 items-center justify-center overflow-hidden rounded-sm bg-muted">
                {result.product.image && (
                  <img
                    src={result.product.image}
                    alt=""
                    loading="lazy"
                    width={48}
                    height={48}
                    className="size-full object-contain"
                  />
                )}
              </span>
              <span className="min-w-0">
                <span className="block truncate font-bold">{result.product.name}</span>
                <span className="block truncate text-sm text-muted-foreground">
                  {result.product.brand}
                </span>
                <span className="block text-sm leading-snug">
                  {reasons.map((reason) => t(lang, reason.key, reason.vars)).join(" · ")}
                </span>
              </span>
              <span className="text-right">
                <span
                  className={cn(
                    "block rounded-sm px-2.5 py-1 font-mono text-lg font-semibold",
                    GRADE_CHIP[result.grade],
                  )}
                >
                  {result.score}
                </span>
                <span className="mt-1 block font-mono text-[11px] text-muted-foreground">
                  {t(lang, "alt_points", { n: gain })}
                </span>
              </span>
            </Link>
            {hasPro && (
              <button
                type="button"
                data-testid="alt-compare"
                aria-pressed={shelf.includes(result.product.ean)}
                onClick={() => toggleShelf(result.product.ean)}
                className="mx-3 mb-3 cursor-pointer rounded-md border-2 border-rule px-3 py-1.5 text-sm font-bold transition-colors hover:bg-secondary focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring aria-pressed:bg-accent aria-pressed:text-accent-foreground"
              >
                {t(lang, shelf.includes(result.product.ean) ? "remove_compare" : "add_compare")}
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
