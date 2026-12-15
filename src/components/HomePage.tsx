import { Link, useNavigate } from "@tanstack/react-router";
import { ScanBarcode } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { BarcodeScanner } from "@/components/BarcodeScanner";
import { GoalPicker } from "@/components/GoalPicker";
import { LabelScan } from "@/components/LabelScan";
import { FilterPicker } from "@/components/PersonalFilters";
import { ProductSearch } from "@/components/ProductSearch";
import { PlansSection } from "@/components/PlansSection";
import { ProUnlockBox } from "@/components/ProUnlock";
import { canUnlockPro, useAllowedGoal, useHasPro } from "@/lib/pro";
import { RouteError } from "@/components/route-states";
import { normalizeEan } from "@/lib/ean";
import { GRADE_CHIP } from "@/lib/grade";
import { isLang, t } from "@/lib/i18n";
import { goalSearch } from "@/lib/scoring";
import { recentLimit, setGoal, setHistoryPro, useGoal, useRecent } from "@/lib/storage";
import { useLang } from "@/lib/use-lang";

import { homeLink, productLink } from "@/lib/paths";
export function Home() {
  const lang = useLang();
  const goal = useAllowedGoal(useGoal());
  const hasPro = useHasPro();
  const recent = useRecent().slice(0, recentLimit(hasPro));
  useEffect(() => setHistoryPro(hasPro), [hasPro]);
  const navigate = useNavigate();
  const [scanning, setScanning] = useState(false);
  const [code, setCode] = useState("");
  const [invalid, setInvalid] = useState(false);

  const openProduct = (ean: string) => navigate(productLink(lang, ean, goal));

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const ean = normalizeEan(code);
    setInvalid(!ean);
    if (ean) void openProduct(ean);
  };

  return (
    <div className="space-y-8">
      <section className="label-box p-5 sm:p-7">
        <h1 className="label-title text-4xl sm:text-6xl">{t(lang, "tagline")}</h1>
        <ul className="mt-5 flex flex-wrap gap-x-4 gap-y-1 border-y-2 border-rule py-2 font-mono text-xs font-semibold uppercase">
          <li>{t(lang, "p_nologin")}</li>
          <li>{t(lang, "p_noads")}</li>
          <li>{t(lang, "p_offline")}</li>
          <li>{t(lang, "p_open")}</li>
        </ul>

        <button
          type="button"
          onClick={() => setScanning(true)}
          className="mt-5 flex w-full cursor-pointer items-center justify-center gap-3 rounded-md border-2 border-rule bg-primary px-6 py-5 text-xl font-extrabold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
        >
          <ScanBarcode className="size-7 shrink-0" aria-hidden="true" />
          {t(lang, "scan_cta")}
        </button>

        <form onSubmit={submit} className="mt-5" noValidate>
          <label htmlFor="ean" className="text-sm font-semibold">
            {t(lang, "manual_label")}
          </label>
          <div className="mt-1.5 grid grid-cols-[minmax(0,1fr)_auto] gap-2">
            <input
              id="ean"
              inputMode="numeric"
              autoComplete="off"
              placeholder="5901234123457"
              value={code}
              onChange={(event) => {
                setCode(event.target.value);
                setInvalid(false);
              }}
              aria-invalid={invalid}
              aria-describedby={invalid ? "ean-error" : undefined}
              className="min-w-0 rounded-md border-2 border-input bg-background px-3 py-2.5 font-mono text-lg tracking-wider placeholder:text-muted-foreground/60 focus-visible:border-rule focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
            />
            <button
              type="submit"
              className="cursor-pointer rounded-md border-2 border-rule bg-card px-5 font-bold transition-colors hover:bg-secondary focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
            >
              {t(lang, "manual_btn")}
            </button>
          </div>
          {invalid && (
            <p id="ean-error" role="alert" className="mt-2 text-sm font-semibold text-destructive">
              {t(lang, "invalid_ean")}
            </p>
          )}
        </form>

        <ProductSearch lang={lang} goal={goal} />
      </section>

      <section>
        <h2 className="label-title mb-3 text-2xl">{t(lang, "goal_title")}</h2>
        <GoalPicker lang={lang} value={goal} onChange={setGoal} />
      </section>

      {hasPro && <LabelScan lang={lang} goal={goal} />}
      {hasPro && <FilterPicker lang={lang} />}

      <section>
        <h2 className="label-title mb-3 text-2xl">{t(lang, "recent")}</h2>
        {recent.length === 0 ? (
          <p className="rounded-md border-2 border-dashed border-input p-5 text-muted-foreground">
            {t(lang, "recent_empty")}
          </p>
        ) : (
          <ul className="divide-y-2 divide-border rounded-md border-2 border-rule bg-card">
            {recent.map((item) => (
              <li key={item.ean}>
                <Link
                  {...productLink(lang, item.ean, goal, item.name)}
                  className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 p-3 transition-colors hover:bg-secondary focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
                >
                  <span className="flex size-12 items-center justify-center overflow-hidden rounded-sm bg-muted">
                    {item.image && (
                      <img
                        src={item.image}
                        alt=""
                        loading="lazy"
                        width={48}
                        height={48}
                        className="size-full object-contain"
                      />
                    )}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate font-bold">{item.name}</span>
                    <span className="block truncate text-sm text-muted-foreground">
                      {item.brand || item.ean}
                    </span>
                  </span>
                  <span
                    className={`rounded-sm px-2.5 py-1 font-mono text-lg font-semibold ${GRADE_CHIP[item.grade]}`}
                  >
                    {item.score}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="label-box p-5 sm:p-7" aria-labelledby="home-how" data-testid="score-how">
        <h2 id="home-how" className="label-title mb-2 text-2xl">
          {t(lang, "how_title")}
        </h2>
        <p className="leading-snug text-muted-foreground">{t(lang, "how_intro")}</p>
        <ul className="mt-3 list-disc space-y-1.5 pl-5 leading-snug">
          {(["how_nova", "how_ing", "how_nut"] as const).map((key) => (
            <li key={key}>{t(lang, key)}</li>
          ))}
        </ul>
        <p className="mt-3 border-t-2 border-rule pt-2 font-mono text-xs font-semibold">
          {t(lang, "how_scale")}
        </p>
      </section>

      <PlansSection lang={lang} onStart={() => setScanning(true)} />

      {canUnlockPro(lang) && <ProUnlockBox />}

      {scanning && (
        <BarcodeScanner
          lang={lang}
          onClose={() => setScanning(false)}
          onDetected={(ean) => {
            setScanning(false);
            void openProduct(ean);
          }}
        />
      )}

      <section className="label-box p-5 sm:p-7" aria-labelledby="home-about">
        <h2 id="home-about" className="label-title mb-2 text-2xl">
          {t(lang, "about_title")}
        </h2>
        <p className="leading-snug text-muted-foreground">{t(lang, "about_text")}</p>
      </section>
    </div>
  );
}
