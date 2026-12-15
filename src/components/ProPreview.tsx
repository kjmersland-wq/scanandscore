import { Lock } from "lucide-react";
import { ScoreGauge } from "@/components/ScoreGauge";
import { GRADE_CHIP } from "@/lib/grade";
import { t, type Lang, type TKey } from "@/lib/i18n";
import { PRO_PRICE, proCheckoutUrl } from "@/lib/pricing";
import { scoreProduct, type Goal, type Product } from "@/lib/scoring";
import { cn } from "@/lib/utils";

const PRO_GOALS: { goal: Goal; label: TKey }[] = [
  { goal: "satiety", label: "goal_satiety" },
  { goal: "lowcarb", label: "goal_lowcarb" },
];

/**
 * Shown after a scan to visitors without Pro: the product's score for the two Pro goals,
 * blurred, so the value is visible before paying. The scores are computed here with the same
 * engine; the blur only hides them, it is a teaser and not a lock.
 */
export function ProPreview({ lang, product }: { lang: Lang; product: Product }) {
  return (
    <section
      aria-labelledby="pro-preview-title"
      data-testid="pro-preview"
      className="label-box p-5"
    >
      <h2 id="pro-preview-title" className="label-title text-2xl">
        {t(lang, "pro_preview_title")}
      </h2>
      <p className="mt-2 text-muted-foreground">{t(lang, "pro_preview_note")}</p>
      <div className="mt-4 grid grid-cols-2 gap-3">
        {PRO_GOALS.map(({ goal, label }) => {
          const result = scoreProduct(product, goal, lang);
          return (
            <div
              key={goal}
              className="relative overflow-hidden rounded-md border-2 border-rule bg-card p-3"
            >
              <p className="relative z-10 text-center text-sm font-extrabold leading-tight">
                {t(lang, label)}
              </p>
              <div aria-hidden="true" className="pointer-events-none select-none blur-md">
                <ScoreGauge
                  score={result.score}
                  grade={result.grade}
                  label=""
                  className="mt-2 w-full"
                />
                <p className={cn("mx-auto mt-1 w-2/3 rounded-sm py-3", GRADE_CHIP[result.grade])} />
              </div>
              <span className="absolute inset-x-0 top-1/2 z-10 flex -translate-y-1/2 justify-center">
                <span className="inline-flex items-center gap-1.5 rounded-sm bg-foreground px-2 py-1 font-mono text-xs font-semibold text-background">
                  <Lock className="size-3.5" aria-hidden="true" />
                  PRO
                </span>
              </span>
            </div>
          );
        })}
      </div>
      <a
        href={proCheckoutUrl(lang)}
        data-testid="pro-preview-cta"
        className="mt-4 block rounded-md border-2 border-rule bg-primary px-5 py-3 text-center font-extrabold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
      >
        {t(lang, "plan_cta_pro")} · {t(lang, "plan_price", { price: PRO_PRICE[lang] })}
      </a>
    </section>
  );
}
