import { Check } from "lucide-react";
import { LicenseForm } from "@/components/ProLicense";
import { ProRewards, ProSourceLine } from "@/components/ProRewards";
import { useProSource, useSalesEnabled } from "@/lib/pro";
import { t, type Lang, type TKey } from "@/lib/i18n";
import { PRO_PRICE, proCheckoutUrl } from "@/lib/pricing";

const cta =
  "mt-5 w-full cursor-pointer rounded-md border-2 border-rule px-5 py-3 font-extrabold transition-colors focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring";

function Feature({ text }: { text: string }) {
  return (
    <li className="grid grid-cols-[auto_minmax(0,1fr)] gap-2 leading-snug">
      <Check className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
      <span className="min-w-0">{text}</span>
    </li>
  );
}

const FREE_FEATURES: TKey[] = ["plan_f_scan", "plan_f_score", "plan_f_additives", "plan_f_photo"];
const PRO_MORE: TKey[] = ["plan_p_filters", "plan_p_history"];

export function PlansSection({ lang, onStart }: { lang: Lang; onStart: () => void }) {
  const sales = useSalesEnabled();
  const source = useProSource();
  // A payment or the family login does not run out; free time from contributions does.
  const settled = source === "paid" || source === "family";

  return (
    <section id="plans" aria-labelledby="plans-title" className="scroll-mt-4">
      <h2 id="plans-title" className="label-title mb-3 text-2xl">
        {t(lang, "plans_title")}
      </h2>
      <p className="-mt-1 mb-3 text-muted-foreground">{t(lang, "plans_intro")}</p>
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
          <h3 className="label-title text-3xl">{t(lang, "plan_pro")}</h3>
          <p className="mt-1 text-muted-foreground">{t(lang, "plan_pro_desc")}</p>
          <p className="mt-4 border-y-2 border-rule py-2">
            <span data-testid="pro-price" className="block font-mono text-lg font-semibold">
              {t(lang, "plan_price", { price: PRO_PRICE[lang] })}
            </span>
            <span className="block text-sm text-muted-foreground">{t(lang, "plan_yearly")}</span>
          </p>
          <ul className="mt-4 flex-1 space-y-2">
            <li className="font-bold">{t(lang, "plan_everything")}</li>
            <Feature
              text={t(lang, "plan_p_goals", {
                a: t(lang, "goal_satiety"),
                b: t(lang, "goal_lowcarb"),
              })}
            />
            <Feature text={t(lang, "plan_p_shelf")} />
            {PRO_MORE.map((key) => (
              <Feature key={key} text={t(lang, key)} />
            ))}
          </ul>
          {sales && source !== null && (
            <div className="mt-5 text-center">
              <ProSourceLine lang={lang} />
            </div>
          )}
          {sales && settled ? null : (
            <a
              href={proCheckoutUrl(lang)}
              className={`${cta} block bg-primary text-center text-primary-foreground hover:bg-primary/90`}
            >
              {t(lang, "plan_cta_pro", { price: PRO_PRICE[lang] })}
            </a>
          )}
          {sales && !settled && (
            <>
              <p className="mt-2 text-sm text-muted-foreground">{t(lang, "pro_payment_note")}</p>
              <LicenseForm lang={lang} />
            </>
          )}
        </article>
      </div>
      <ProRewards lang={lang} />
    </section>
  );
}
