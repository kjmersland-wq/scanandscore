import { createFileRoute, Link } from "@tanstack/react-router";
import { ScanBarcode } from "lucide-react";
import { useState, type FormEvent } from "react";
import { BarcodeScanner } from "@/components/BarcodeScanner";
import { GoalPicker } from "@/components/GoalPicker";
import { RouteError } from "@/components/route-states";
import { normalizeEan } from "@/lib/ean";
import { GRADE_CHIP } from "@/lib/grade";
import { isLang, t } from "@/lib/i18n";
import { goalSearch } from "@/lib/scoring";
import { localizedHead, originQueryOptions } from "@/lib/seo";
import { setGoal, useGoal, useRecent } from "@/lib/storage";
import { useLang } from "@/lib/use-lang";

export const Route = createFileRoute("/$lang/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(originQueryOptions),
  head: ({ params, loaderData }) => {
    const lang = isLang(params.lang) ? params.lang : "en";
    return localizedHead({
      lang,
      path: "",
      title: t(lang, "meta_title"),
      description: t(lang, "meta_description"),
      origin: loaderData,
    });
  },
  component: Home,
  errorComponent: RouteError,
  notFoundComponent: () => null,
});

function Home() {
  const lang = useLang();
  const goal = useGoal();
  const recent = useRecent();
  const navigate = Route.useNavigate();
  const [scanning, setScanning] = useState(false);
  const [code, setCode] = useState("");
  const [invalid, setInvalid] = useState(false);

  const openProduct = (ean: string) =>
    navigate({ to: "/$lang/product/$ean", params: { lang, ean }, search: goalSearch(goal) });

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
      </section>

      <section>
        <h2 className="label-title mb-3 text-2xl">{t(lang, "goal_title")}</h2>
        <GoalPicker lang={lang} value={goal} onChange={setGoal} />
      </section>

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
                  to="/$lang/product/$ean"
                  params={{ lang, ean: item.ean }}
                  search={goalSearch(goal)}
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
    </div>
  );
}
