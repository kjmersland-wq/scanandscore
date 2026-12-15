import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Check, Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { ProLockNotice } from "@/components/ProLockNotice";
import { GRADE_CHIP } from "@/lib/grade";
import { t, type Lang } from "@/lib/i18n";
import { productLink } from "@/lib/paths";
import { useHasPro } from "@/lib/pro";
import { MIN_QUERY, searchProducts } from "@/lib/product-search";
import type { Goal } from "@/lib/scoring";
import { toggleShelf, useShelf } from "@/lib/storage";
import { cn } from "@/lib/utils";

const DEBOUNCE_MS = 350;
const EXAMPLES = [
  { ean: "3017620422003", label: "example_nutella" },
  { ean: "5449000000996", label: "example_cola" },
] as const;

function useDebounced(value: string, delay: number) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delay);
    return () => window.clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

/** Search by name or brand, for checking products and building comparisons from home. */
export function ProductSearch({ lang, goal }: { lang: Lang; goal: Goal }) {
  const [text, setText] = useState("");
  const query = useDebounced(text.trim(), DEBOUNCE_MS);
  const hasPro = useHasPro();
  const shelf = useShelf();
  const [locked, setLocked] = useState(false);
  const enabled = query.length >= MIN_QUERY;
  const search = useQuery({
    queryKey: ["product-search", query, lang, goal],
    queryFn: ({ signal }) => searchProducts(query, lang, goal, signal),
    enabled,
    staleTime: 10 * 60_000,
    retry: false,
  });

  return (
    <div className="mt-5" data-testid="product-search">
      <label htmlFor="product-search" className="text-sm font-semibold">
        {t(lang, "search_label")}
      </label>
      <input
        id="product-search"
        type="search"
        enterKeyHint="search"
        autoComplete="off"
        placeholder={t(lang, "search_placeholder")}
        value={text}
        onChange={(event) => setText(event.target.value)}
        className="mt-1.5 w-full min-w-0 rounded-md border-2 border-input bg-background px-3 py-2.5 text-base placeholder:text-muted-foreground/60 focus-visible:border-rule focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
      />
      <p className="mt-2 flex flex-wrap items-center gap-2 text-sm">
        <span className="text-muted-foreground">{t(lang, "example_try")}</span>
        {EXAMPLES.map(({ ean, label }) => (
          <Link
            key={ean}
            {...productLink(lang, ean, goal)}
            data-testid={`example-${ean}`}
            className="rounded-md border-2 border-rule bg-card px-2.5 py-1 font-semibold transition-colors hover:bg-secondary focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
          >
            {t(lang, label)}
          </Link>
        ))}
      </p>
      {enabled && search.isFetching && (
        <p role="status" className="mt-2 text-sm text-muted-foreground">
          {t(lang, "search_loading")}
        </p>
      )}
      {enabled && search.isError && (
        <p role="alert" className="mt-2 text-sm font-semibold text-destructive">
          {t(lang, "search_error")}
        </p>
      )}
      {enabled && search.isSuccess && search.data.length === 0 && (
        <p className="mt-2 text-sm text-muted-foreground">{t(lang, "search_empty")}</p>
      )}
      {enabled && search.data && search.data.length > 0 && (
        <ul
          data-testid="search-results"
          className="mt-3 divide-y-2 divide-border rounded-md border-2 border-rule bg-card"
        >
          {search.data.map(({ product, score, grade }) => {
            const onShelf = shelf.includes(product.ean);
            return (
              <li key={product.ean} className="p-3">
                <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3">
                  <span className="flex size-12 items-center justify-center overflow-hidden rounded-sm bg-muted">
                    {product.image && (
                      <img
                        src={product.image}
                        alt=""
                        loading="lazy"
                        width={48}
                        height={48}
                        className="size-full object-contain"
                      />
                    )}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate font-bold">{product.name}</span>
                    <span className="block truncate text-sm text-muted-foreground">
                      {product.brand || product.ean}
                    </span>
                  </span>
                  <span
                    className={cn(
                      "rounded-sm px-2.5 py-1 font-mono text-lg font-semibold",
                      GRADE_CHIP[grade],
                    )}
                  >
                    {score}
                  </span>
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <Link
                    {...productLink(lang, product.ean, goal, product.name)}
                    className="rounded-md border-2 border-rule bg-primary px-3 py-2 text-center text-sm font-bold text-primary-foreground hover:bg-primary/90 focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
                  >
                    {t(lang, "search_see")}
                  </Link>
                  <button
                    type="button"
                    aria-pressed={onShelf}
                    onClick={() => {
                      if (!hasPro && !onShelf) setLocked(true);
                      else toggleShelf(product.ean);
                    }}
                    className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-md border-2 border-rule px-3 py-2 text-sm font-bold hover:bg-secondary focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring aria-pressed:bg-accent aria-pressed:text-accent-foreground"
                  >
                    {onShelf ? (
                      <Check className="size-4 shrink-0" aria-hidden="true" />
                    ) : (
                      <Plus className="size-4 shrink-0" aria-hidden="true" />
                    )}
                    {t(lang, onShelf ? "remove_compare" : "add_compare")}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {locked && !hasPro && <ProLockNotice lang={lang} />}
    </div>
  );
}
