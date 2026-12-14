import { Check } from "lucide-react";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { LicenseForm } from "@/components/ProLicense";
import { startCheckout } from "@/lib/billing.functions";
import { useSalesEnabled } from "@/lib/pro";
import { useLicense } from "@/lib/storage";
import { t, type Lang, type TKey } from "@/lib/i18n";
import { PRO_PRICE } from "@/lib/pricing";

const cta =
  "mt-5 w-full cursor-pointer rounded-md border-2 border-rule px-5 py-3 font-extrabold transition-colors focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring";

function Feature({ text, soon }: { text: string; soon?: string }) {
  return (
    <li className="grid grid-cols-[auto_minmax(0,1fr)] gap-2 leading-snug">
      <Check className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
      <span className="min-w-0">
        {text}
        {soon && (
          <span className="ml-2 inline-block rounded-sm border border-input px-1.5 py-0.5 align-middle font-mono text-[10px] font-semibold uppercase text-muted-foreground">
            {soon}
          </span>
        )}
      </span>
    </li>
  );
}

const FREE_FEATURES: TKey[] = ["plan_f_scan", "plan_f_score", "plan_f_additives"];
const PRO_SOON: TKey[] = ["plan_p_filters", "plan_p_photo", "plan_p_history"];

export function PlansSection({ lang, onStart }: { lang: Lang; onStart: () => void }) {
  const [notice, setNotice] = useState(false);
  const soon = t(lang, "plan_soon");
  const sales = useSalesEnabled();
  const licensed = useLicense() !== null;
  const start = useServerFn(startCheckout);
  const checkout = useMutation({
    mutationFn: () => start({ data: { lang } }),
    onSuccess: ({ url }) => window.location.assign(url),
  });

  return (
    <section id="plans" aria-labelledby="plans-title" className="scroll-mt-4">
      <h2 id="plans-title" className="label-title mb-3 text-2xl">
        {t(lang, "plans_title")}
      </h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <article data-testid="plan-free" className="label-box flex flex-col p-5">
          <h3 className="label-title text-3xl">{t(lang, "plan_free")}</h3>
          <p className="mt-1 text-muted-foreground">{t(lang, "plan_free_desc")}</p>
          <p className="mt-4 border-y-2 border-rule py-2 font-mono text-lg font-semibold">
            {t(lang, "plan_free_price")}
          </p>
          <ul className="mt-4 flex-1 space-y-2">
            {FREE_FEATURES.map((key) => (
              <Feature key={key} text={t(lang, key)} />
            ))}
            <Feature text={t(lang, "plan_f_goal", { goal: t(lang, "goal_clean") })} />
            <Feature text={t(lang, "plan_f_recent")} />
          </ul>
          <button type="button" onClick={onStart} className={`${cta} bg-card hover:bg-secondary`}>
            {t(lang, "plan_cta_free")}
          </button>
        </article>

        <article data-testid="plan-pro" className="label-box flex flex-col p-5">
          <h3 className="label-title flex items-center gap-2 text-3xl">
            {t(lang, "plan_pro")}
            <span className="rounded-sm bg-accent px-1.5 py-0.5 font-mono text-[10px] font-semibold tracking-normal text-accent-foreground">
              PRO
            </span>
          </h3>
          <p className="mt-1 text-muted-foreground">{t(lang, "plan_pro_desc")}</p>
          <p className="mt-4 border-y-2 border-rule py-2">
            <span data-testid="pro-price" className="block font-mono text-lg font-semibold">
              {t(lang, "plan_price", { price: PRO_PRICE[lang] })}
            </span>
            <span className="block text-sm text-muted-foreground">{t(lang, "plan_yearly")}</span>
          </p>
          <ul className="mt-4 flex-1 space-y-2">
            <Feature
              text={t(lang, "plan_p_goals", {
                a: t(lang, "goal_satiety"),
                b: t(lang, "goal_lowcarb"),
              })}
            />
            <Feature text={t(lang, "plan_p_shelf")} />
            {PRO_SOON.map((key) => (
              <Feature key={key} text={t(lang, key)} soon={soon} />
            ))}
          </ul>
          {sales && licensed ? (
            <p className="mt-5 text-center font-extrabold">{t(lang, "pro_active")}</p>
          ) : (
            <button
              type="button"
              disabled={checkout.isPending || checkout.isSuccess}
              onClick={() => (sales ? checkout.mutate() : setNotice(true))}
              className={`${cta} bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-60`}
            >
              {t(lang, checkout.isPending || checkout.isSuccess ? "pro_opening" : "plan_cta_pro")}
            </button>
          )}
          <p role="status" className="mt-3 text-sm font-semibold empty:hidden">
            {!sales && notice ? t(lang, "plan_pro_notice") : ""}
            {checkout.isError ? t(lang, "pro_checkout_error") : ""}
          </p>
          {sales && !licensed && (
            <>
              <p className="mt-2 text-sm text-muted-foreground">{t(lang, "pro_payment_note")}</p>
              <LicenseForm lang={lang} />
            </>
          )}
        </article>
      </div>
    </section>
  );
}
