import { useSuspenseQuery } from "@tanstack/react-query";
import { Link, notFound, useLocation, useNavigate, useParams, useSearch } from "@tanstack/react-router";
import { Check, Link2, Minus, Plus, TriangleAlert } from "lucide-react";
import { useEffect, useState } from "react";
import { GoalPicker } from "@/components/GoalPicker";
import { FilterResult } from "@/components/PersonalFilters";
import { Alternatives, NovaConfidence } from "@/components/ProductInsights";
import { ProLockNotice } from "@/components/ProLockNotice";
import { ProPreview } from "@/components/ProPreview";
import { ShareFindButton } from "@/components/ShareFindButton";
import { useAllowedGoal, useHasPro } from "@/lib/pro";
import { ProductNotFound, RouteError } from "@/components/route-states";
import { ScoreGauge } from "@/components/ScoreGauge";
import { formatAdditiveCode } from "@/lib/additives";
import { normalizeEan } from "@/lib/ean";
import { GRADE_CHIP, RISK_CHIP } from "@/lib/grade";
import { isLang, t, type TKey } from "@/lib/i18n";
import { scanQueryOptions } from "@/lib/scan";
import { goalSearch, parseGoal, type HiddenId, type Nutrients } from "@/lib/scoring";
import { addRecent, markFirstScan, setGoal, setHistoryPro, toggleShelf, useShelf } from "@/lib/storage";
import { useLang } from "@/lib/use-lang";
import { cn } from "@/lib/utils";

import { eanFromParam, homeLink, productLink, productPath } from "@/lib/paths";
const NUTRIENT_ROWS: { key: keyof Nutrients; label: TKey; unit: string }[] = [
  { key: "kcal", label: "n_energy", unit: "kcal" },
  { key: "carbs", label: "n_carbs", unit: "g" },
  { key: "sugar", label: "n_sugar", unit: "g" },
  { key: "satFat", label: "n_satfat", unit: "g" },
  { key: "fiber", label: "n_fiber", unit: "g" },
  { key: "protein", label: "n_protein", unit: "g" },
  { key: "salt", label: "n_salt", unit: "g" },
];
const HIDDEN_IDS: HiddenId[] = ["sugar", "palm", "hydro", "filler"];
const outlineButton =
  "inline-flex cursor-pointer items-center justify-center gap-2 rounded-md border-2 border-rule px-4 py-3 text-center font-bold transition-colors focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring";

export function ProductPage() {
  const lang = useLang();
  const params = useParams({ strict: false });
  const goal = useAllowedGoal(parseGoal(useSearch({ strict: false }).goal));
  const hasPro = useHasPro();
  const navigate = useNavigate();
  const pathname = useLocation({ select: (location) => location.pathname });
  const ean = normalizeEan(eanFromParam(params.ean ?? "") ?? "") ?? params.ean ?? "";
  const { data } = useSuspenseQuery(scanQueryOptions(ean, lang, goal));
  if (!data) throw notFound();

  const shelf = useShelf();
  const onShelf = shelf.includes(ean);
  const [shelfFull, setShelfFull] = useState(false);
  const [shelfLocked, setShelfLocked] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const { product, score, grade } = data;

  useEffect(() => {
    setHistoryPro(hasPro);
    markFirstScan();
    addRecent({ ean, name: product.name, brand: product.brand, image: product.image, score, grade });
  }, [ean, hasPro, product.name, product.brand, product.image, score, grade]);

  return (
    <article className="space-y-6">
      <header className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4">
        <span className="flex size-20 items-center justify-center overflow-hidden rounded-md border-2 border-rule bg-card">
          {product.image && (
            <img
              src={product.image}
              alt=""
              fetchPriority="high"
              width={80}
              height={80}
              className="size-full object-contain"
            />
          )}
        </span>
        <div className="min-w-0">
          <h1 className="label-title text-3xl sm:text-4xl">{product.name}</h1>
          <p className="mt-1 truncate text-muted-foreground">
            {[product.brand, product.quantity].filter(Boolean).join(" · ")}
          </p>
          <p className="font-mono text-xs text-muted-foreground">{ean}</p>
          {product.contributed && (
            <p
              data-testid="contributed-badge"
              className="mt-1.5 inline-block rounded-sm border-2 border-rule px-2 py-0.5 font-mono text-xs font-semibold uppercase"
            >
              {t(lang, "contrib_badge")}
            </p>
          )}
        </div>
      </header>

      <section className="label-box p-5">
        <div className="flex flex-col items-center">
          <ScoreGauge
            score={score}
            grade={grade}
            label={t(lang, "score")}
            className="w-full max-w-72"
          />
          <p
            data-testid="grade"
            className={cn("mt-3 rounded-sm px-3 py-1.5 text-lg font-extrabold", GRADE_CHIP[grade])}
          >
            {t(lang, `grade_${grade}`)}
          </p>
        </div>
        <div className="mt-5 border-t-2 border-rule pt-4">
          <h2 className="mb-2 font-mono text-xs font-semibold uppercase">{t(lang, "goal_title")}</h2>
          <GoalPicker
            lang={lang}
            value={goal}
            onChange={(next) => {
              setGoal(next);
              void navigate({ ...productLink(lang, ean, next, product.name), replace: true, resetScroll: false });
            }}
          />
        </div>
      </section>

      {hasPro && <FilterResult lang={lang} product={product} />}

      <NovaConfidence lang={lang} data={data} />

      {!hasPro && <ProPreview lang={lang} product={product} />}

      <div className="grid gap-2 sm:grid-cols-2">
        <button
          type="button"
          aria-pressed={onShelf}
          onClick={() => {
            // Removing stays possible without Pro; adding does not.
            if (!hasPro && !onShelf) setShelfLocked(true);
            else setShelfFull(!toggleShelf(ean));
          }}
          className={cn(outlineButton, onShelf ? "bg-accent text-accent-foreground" : "bg-card hover:bg-secondary")}
        >
          {onShelf ? <Check className="size-5 shrink-0" /> : <Plus className="size-5 shrink-0" />}
          {t(lang, onShelf ? "remove_compare" : "add_compare")}
          <span className="rounded-sm bg-foreground px-1.5 py-0.5 font-mono text-[10px] text-background">
            PRO
          </span>
        </button>
        <Link {...homeLink(lang)} className={cn(outlineButton, "bg-primary text-primary-foreground hover:bg-primary/90")}>
          {t(lang, "scan_another")}
        </Link>
        <ShareFindButton
          lang={lang}
          data={data}
          pathname={pathname}
          className={cn(outlineButton, "w-full bg-card hover:bg-secondary")}
        />
        <button
          type="button"
          data-testid="copy-link"
          onClick={() => {
            void navigator.clipboard
              ?.writeText(
                `${window.location.origin}${productPath(lang, ean, product.name)}${window.location.search}`,
              )
              .then(() => {
                setLinkCopied(true);
                window.setTimeout(() => setLinkCopied(false), 2500);
              })
              .catch(() => undefined);
          }}
          className={cn(outlineButton, "bg-card hover:bg-secondary")}
        >
          {linkCopied ? <Check className="size-5 shrink-0" /> : <Link2 className="size-5 shrink-0" />}
          {t(lang, linkCopied ? "link_copied" : "copy_link")}
        </button>
        {shelfLocked && !hasPro && (
          <div className="sm:col-span-2">
            <ProLockNotice lang={lang} />
          </div>
        )}
        {shelfFull && (
          <p role="alert" className="text-sm font-semibold text-destructive sm:col-span-2">
            {t(lang, "compare_full")}
          </p>
        )}
      </div>

      <Alternatives lang={lang} data={data} goal={goal} />

      <section>
        <h2 className="label-title mb-3 text-2xl">{t(lang, "why")}</h2>
        <ul className="divide-y divide-border rounded-md border-2 border-rule bg-card">
          {data.factors.map((factor) => (
            <li key={factor.id} className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 px-3 py-2.5">
              <span
                className={cn(
                  "w-12 rounded-sm py-0.5 text-center font-mono text-sm font-semibold",
                  factor.points > 0 ? GRADE_CHIP.great : GRADE_CHIP.avoid,
                )}
              >
                {factor.points > 0 ? `+${factor.points}` : `−${Math.abs(factor.points)}`}
              </span>
              <span className="min-w-0">{factor.label}</span>
            </li>
          ))}
        </ul>
        {data.partial && (
          <p className="mt-3 grid grid-cols-[auto_minmax(0,1fr)] gap-2 text-sm text-muted-foreground">
            <TriangleAlert className="mt-0.5 size-4" aria-hidden="true" />
            {t(lang, "partial")}
          </p>
        )}
      </section>

      <section>
        <h2 className="label-title mb-3 text-2xl">{t(lang, "additives")}</h2>
        {data.additives.length === 0 ? (
          <p className="rounded-md border-2 border-rule bg-card p-3">{t(lang, "no_additives")}</p>
        ) : (
          <ul className="divide-y divide-border rounded-md border-2 border-rule bg-card">
            {data.additives.map((additive) => (
              <li
                key={additive.code}
                className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-3 py-2.5"
              >
                <span
                  className={cn(
                    "w-16 rounded-sm py-0.5 text-center font-mono text-sm font-semibold",
                    RISK_CHIP[additive.risk],
                  )}
                >
                  {formatAdditiveCode(additive.code)}
                </span>
                <span className="min-w-0">
                  <span className="block font-semibold leading-tight">
                    {additive.name ?? formatAdditiveCode(additive.code)}
                  </span>
                  <span className="block text-sm text-muted-foreground">
                    {t(lang, `role_${additive.role}`)}
                  </span>
                </span>
                <span className="text-sm font-bold">{t(lang, `risk_${additive.risk}`)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2 className="label-title mb-3 text-2xl">{t(lang, "purity")}</h2>
        <ul className="grid grid-cols-2 gap-2">
          {HIDDEN_IDS.map((id) => {
            const found = data.hidden.some((h) => h.id === id);
            return (
              <li
                key={id}
                className={cn(
                  "grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2 rounded-md border-2 border-rule p-3 font-semibold",
                  found ? GRADE_CHIP.avoid : "bg-card",
                )}
              >
                {found ? (
                  <TriangleAlert className="size-5" aria-hidden="true" />
                ) : (
                  <Minus className="size-5 text-muted-foreground" aria-hidden="true" />
                )}
                <span className={cn("min-w-0", !found && "text-muted-foreground line-through")}>
                  {t(lang, `h_${id}`)}
                </span>
              </li>
            );
          })}
        </ul>
        {data.hidden.length === 0 && (
          <p className="mt-2 text-sm text-muted-foreground">{t(lang, "purity_none")}</p>
        )}
      </section>

      <section className="label-box p-4">
        <h2 className="label-title border-b-4 border-rule pb-2 text-2xl">{t(lang, "nutrition")}</h2>
        <dl>
          {NUTRIENT_ROWS.map((row) => {
            const value = product.nutrients[row.key];
            return (
              <div key={row.key} className="flex justify-between gap-3 border-b border-rule py-1.5">
                <dt className="min-w-0 font-semibold">{t(lang, row.label)}</dt>
                <dd className="shrink-0 font-mono">
                  {value === null ? "–" : `${Math.round(value * 10) / 10} ${row.unit}`}
                </dd>
              </div>
            );
          })}
          <div className="flex justify-between gap-3 pt-2">
            <dt className="min-w-0 font-semibold">{t(lang, "processing")}</dt>
            <dd className="shrink-0 font-mono">
              {product.nova === null
                ? t(lang, "unknown")
                : `NOVA ${product.nova} · ${t(lang, `nova_${product.nova}`)}`}
            </dd>
          </div>
        </dl>
      </section>

      {product.ingredientsText && (
        <details className="rounded-md border-2 border-rule bg-card p-3">
          <summary className="cursor-pointer font-bold">{t(lang, "ingredients")}</summary>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            {product.ingredientsText}
          </p>
        </details>
      )}

      <p className="text-sm text-muted-foreground">{t(lang, "preliminary")}</p>
    </article>
  );
}
