import { useQueries } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { X } from "lucide-react";
import { GoalPicker } from "@/components/GoalPicker";
import { RouteError } from "@/components/route-states";
import { ScoreGauge } from "@/components/ScoreGauge";
import { GRADE_CHIP } from "@/lib/grade";
import { isLang, t, type Lang } from "@/lib/i18n";
import { scanQueryOptions } from "@/lib/scan";
import { goalSearch, type Goal, type ScanResult } from "@/lib/scoring";
import { localizedHead, originQueryOptions } from "@/lib/seo";
import { setGoal, toggleShelf, useGoal, useShelf } from "@/lib/storage";
import { useLang } from "@/lib/use-lang";

export const Route = createFileRoute("/$lang/compare")({
  loader: ({ context }) => context.queryClient.ensureQueryData(originQueryOptions),
  head: ({ params, loaderData }) => {
    const lang = isLang(params.lang) ? params.lang : "en";
    return localizedHead({
      lang,
      path: "/compare",
      title: `${t(lang, "compare_title")} | Scan & Score`,
      description: t(lang, "compare_intro"),
      origin: loaderData,
    });
  },
  component: ComparePage,
  errorComponent: RouteError,
  notFoundComponent: () => null,
});

function ComparePage() {
  const lang = useLang();
  const goal = useGoal();
  const shelf = useShelf();
  // The shelf lives in this browser only, so these lookups cannot run in the route loader.
  const results = useQueries({ queries: shelf.map((ean) => scanQueryOptions(ean, lang, goal)) });
  const scores = results.map((r) => r.data?.score ?? -1);
  const best = Math.max(...scores, -1);
  // A tie has no winner.
  const showBest = best >= 0 && scores.length > 1 && scores.filter((s) => s === best).length === 1;

  return (
    <div className="space-y-6">
      <header>
        <h1 className="label-title text-4xl sm:text-5xl">{t(lang, "compare_title")}</h1>
        <p className="mt-2 text-muted-foreground">{t(lang, "compare_intro")}</p>
      </header>

      {shelf.length === 0 ? (
        <div className="rounded-md border-2 border-dashed border-input p-6 text-center">
          <p className="text-muted-foreground">{t(lang, "compare_empty")}</p>
          <Link
            to="/$lang"
            params={{ lang }}
            className="mt-4 inline-flex rounded-md border-2 border-rule bg-primary px-5 py-3 font-bold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
          >
            {t(lang, "scan_cta")}
          </Link>
        </div>
      ) : (
        <>
          <GoalPicker lang={lang} value={goal} onChange={setGoal} />
          <ul
            className="grid gap-2 sm:gap-3"
            style={{ gridTemplateColumns: `repeat(${shelf.length}, minmax(0, 1fr))` }}
          >
            {shelf.map((ean, index) => {
              const result = results[index];
              return (
                <li key={ean} className="label-box flex min-w-0 flex-col p-2 sm:p-4">
                  <div className="flex items-start justify-between gap-1">
                    <span className="min-h-6 min-w-0">
                      {showBest && result?.data?.score === best && (
                        <span className="rounded-sm bg-accent px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase text-accent-foreground">
                          {t(lang, "best")}
                        </span>
                      )}
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleShelf(ean)}
                      aria-label={`${t(lang, "remove")} ${result?.data?.product.name ?? ean}`}
                      className="shrink-0 cursor-pointer rounded-sm p-1 hover:bg-secondary focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
                    >
                      <X className="size-4" />
                    </button>
                  </div>
                  {result?.data ? (
                    <Column lang={lang} goal={goal} scan={result.data} />
                  ) : (
                    <p className="py-6 text-sm text-muted-foreground">
                      {result?.isPending ? t(lang, "loading") : t(lang, "err_text")}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}

function Column({ lang, goal, scan }: { lang: Lang; goal: Goal; scan: ScanResult }) {
  const { product } = scan;
  const n = product.nutrients;
  const g = (value: number | null) => (value === null ? "–" : `${Math.round(value * 10) / 10} g`);
  const risky = scan.additives.filter((a) => a.risk === "red" || a.risk === "yellow").length;
  const rows: [string, string][] = [
    [t(lang, "processing"), product.nova === null ? "–" : `NOVA ${product.nova}`],
    [t(lang, "n_sugar"), g(n.sugar)],
    [t(lang, "n_salt"), g(n.salt)],
    [t(lang, "n_satfat"), g(n.satFat)],
    [t(lang, "n_fiber"), g(n.fiber)],
    [t(lang, "n_protein"), g(n.protein)],
    [t(lang, "additives"), `${risky} / ${scan.additives.length}`],
    [t(lang, "purity"), String(scan.hidden.length)],
  ];
  return (
    <>
      <Link
        to="/$lang/product/$ean"
        params={{ lang, ean: product.ean }}
        search={goalSearch(goal)}
        className="rounded-sm focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
      >
        <span className="mx-auto flex size-16 items-center justify-center overflow-hidden rounded-sm bg-muted">
          {product.image && (
            <img src={product.image} alt="" width={64} height={64} className="size-full object-contain" />
          )}
        </span>
        <h2 className="mt-2 line-clamp-2 min-h-10 text-sm font-bold leading-tight sm:text-base">
          {product.name}
        </h2>
      </Link>
      <ScoreGauge score={scan.score} grade={scan.grade} label={t(lang, "score")} className="mt-2 w-full" />
      <p className={`mt-2 rounded-sm px-1.5 py-1 text-center text-xs font-bold sm:text-sm ${GRADE_CHIP[scan.grade]}`}>
        {t(lang, `grade_${scan.grade}`)}
      </p>
      <dl className="mt-3 border-t-4 border-rule">
        {rows.map(([label, value]) => (
          <div key={label} className="border-b border-rule py-1.5">
            <dt className="truncate text-xs text-muted-foreground">{label}</dt>
            <dd className="font-mono text-sm font-semibold">{value}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}
