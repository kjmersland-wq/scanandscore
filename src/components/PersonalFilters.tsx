import { ProBadge } from "@/components/ProBadge";
import { Check, ShieldAlert, ShieldCheck, TriangleAlert } from "lucide-react";
import { checkFilters, FILTER_HIT_LABEL, FILTER_IDS, FILTER_LABEL } from "@/lib/filters";
import { t, type Lang } from "@/lib/i18n";
import type { Product } from "@/lib/scoring";
import { toggleFilter, useFilters } from "@/lib/storage";
import { cn } from "@/lib/utils";

/** Pro: the visitor picks what to avoid. Saved on the device. */
export function FilterPicker({ lang }: { lang: Lang }) {
  const active = useFilters();
  return (
    <section data-testid="filters" aria-labelledby="filters-title" className="label-box p-5">
      <h2 id="filters-title" className="label-title text-2xl">
        {t(lang, "filters_title")}
        <ProBadge lang={lang} />
      </h2>
      <p className="mt-1 text-muted-foreground">{t(lang, "filters_intro")}</p>
      <ul className="mt-4 flex flex-wrap gap-2">
        {FILTER_IDS.map((id) => {
          const on = active.includes(id);
          return (
            <li key={id}>
              <button
                type="button"
                aria-pressed={on}
                data-testid={`filter-${id}`}
                onClick={() => toggleFilter(id)}
                className={cn(
                  "inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-md border-2 border-rule px-3 py-2 font-semibold transition-colors focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring",
                  on ? "bg-accent text-accent-foreground" : "bg-card hover:bg-secondary",
                )}
              >
                {on && <Check className="size-4 shrink-0" aria-hidden="true" />}
                {t(lang, FILTER_LABEL[id])}
              </button>
            </li>
          );
        })}
      </ul>
      <p className="mt-3 text-sm text-muted-foreground">{t(lang, "filters_note")}</p>
    </section>
  );
}

/** Pro: what the visitor's filters find in this product. Nothing is shown without active filters. */
export function FilterResult({ lang, product }: { lang: Lang; product: Product }) {
  const active = useFilters();
  if (active.length === 0) return null;
  const { checked, hits, unchecked } = checkFilters(product, active);
  const list = hits.map((id) => t(lang, FILTER_HIT_LABEL[id])).join(", ");
  const [Icon, text, tone] = !checked
    ? [TriangleAlert, t(lang, "filters_unknown"), "bg-card"]
    : hits.length > 0
      ? [ShieldAlert, t(lang, "filters_hit", { list }), "bg-destructive/10 text-destructive"]
      : [ShieldCheck, t(lang, "filters_clear"), "bg-card"];
  const skipped = unchecked.map((id) => t(lang, FILTER_LABEL[id])).join(", ");
  return (
    <div data-testid="filter-result-box" className="space-y-1.5">
      <p
        data-testid="filter-result"
        data-hits={hits.join(",")}
        role={hits.length > 0 ? "alert" : "status"}
        className={cn(
          "grid grid-cols-[auto_minmax(0,1fr)] items-start gap-2 rounded-md border-2 border-rule p-3 font-semibold",
          tone,
        )}
      >
        <Icon className="mt-0.5 size-5" aria-hidden="true" />
        <span className="min-w-0">{text}</span>
      </p>
      {checked && unchecked.length > 0 && (
        <p data-testid="filter-unchecked" className="text-sm text-muted-foreground">
          {t(lang, "filters_partial", { list: skipped })}
        </p>
      )}
    </div>
  );
}
