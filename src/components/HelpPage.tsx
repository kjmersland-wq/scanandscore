import { Link } from "@tanstack/react-router";
import { PhotoGuideArt } from "@/components/PhotoGuideArt";
import { t, type Lang, type TKey } from "@/lib/i18n";
import { homeLink } from "@/lib/paths";
import { PRO_PRICE } from "@/lib/pricing";
import { FAQ_KEYS } from "@/lib/structured-data";
import { useLang } from "@/lib/use-lang";

const SCAN_STEPS: [TKey, TKey][] = [
  ["help_s1_t", "help_s1_d"],
  ["help_s2_t", "help_s2_d"],
  ["help_s3_t", "help_s3_d"],
  ["help_s4_t", "help_s4_d"],
  ["help_s5_t", "help_s5_d"],
];
const PHOTO_STEPS: [TKey, TKey][] = [
  ["help_p1_t", "help_p1_d"],
  ["help_p2_t", "help_p2_d"],
  ["help_p3_t", "help_p3_d"],
  ["help_p4_t", "help_p4_d"],
];

function Steps({ lang, steps }: { lang: Lang; steps: [TKey, TKey][] }) {
  return (
    <ol className="space-y-4">
      {steps.map(([title, text], index) => (
        <li key={title} className="grid grid-cols-[auto_minmax(0,1fr)] gap-3">
          <span
            aria-hidden="true"
            className="flex size-9 shrink-0 items-center justify-center rounded-sm bg-primary font-mono text-lg font-semibold text-primary-foreground"
          >
            {index + 1}
          </span>
          <span className="min-w-0">
            <span className="block font-bold leading-snug">{t(lang, title)}</span>
            <span className="mt-0.5 block leading-snug text-muted-foreground">{t(lang, text)}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}

export function HelpPage() {
  const lang = useLang();
  return (
    <div className="space-y-8">
      <header>
        <h1 className="label-title text-4xl sm:text-5xl">{t(lang, "help_title")}</h1>
        <p className="mt-2 text-muted-foreground">{t(lang, "help_intro")}</p>
      </header>

      <section className="label-box p-5 sm:p-7" aria-labelledby="help-steps">
        <h2 id="help-steps" className="label-title mb-4 text-2xl">
          {t(lang, "help_steps")}
        </h2>
        <Steps lang={lang} steps={SCAN_STEPS} />
      </section>

      <section className="label-box p-5 sm:p-7" aria-labelledby="help-pro" data-testid="help-pro">
        <h2 id="help-pro" className="label-title mb-4 text-2xl">
          {t(lang, "help_pro_title")}
        </h2>
        <dl className="space-y-4">
          <div>
            <dt className="font-bold">{t(lang, "help_pro_free_t")}</dt>
            <dd className="mt-0.5 leading-snug text-muted-foreground">
              {t(lang, "help_pro_free_d")}
            </dd>
          </div>
          <div>
            <dt className="font-bold">Pro · {t(lang, "plan_price", { price: PRO_PRICE[lang] })}</dt>
            <dd className="mt-0.5 leading-snug text-muted-foreground">
              {t(lang, "help_pro_pro_d")}
            </dd>
          </div>
          <div>
            <dt className="font-bold">{t(lang, "help_rewards_title")}</dt>
            <dd className="mt-0.5 leading-snug text-muted-foreground">
              {t(lang, "help_rewards_d")}
            </dd>
          </div>
        </dl>
      </section>

      <section
        className="label-box p-5 sm:p-7"
        aria-labelledby="help-signals"
        data-testid="help-signals"
      >
        <h2 id="help-signals" className="label-title mb-4 text-2xl">
          {t(lang, "help_signals_title")}
        </h2>
        <dl className="space-y-4">
          <div>
            <dt className="font-bold">{t(lang, "nova_title")}</dt>
            <dd className="mt-0.5 leading-snug text-muted-foreground">{t(lang, "help_nova_d")}</dd>
          </div>
          <div>
            <dt className="font-bold">{t(lang, "conf_title")}</dt>
            <dd className="mt-0.5 leading-snug text-muted-foreground">{t(lang, "help_conf_d")}</dd>
          </div>
          <div>
            <dt className="font-bold">{t(lang, "alt_title")}</dt>
            <dd className="mt-0.5 leading-snug text-muted-foreground">{t(lang, "help_alt_d")}</dd>
          </div>
        </dl>
      </section>

      <section className="label-box p-5 sm:p-7" aria-labelledby="help-photo">
        <h2 id="help-photo" className="label-title text-2xl">
          {t(lang, "help_photo_title")}
        </h2>
        <p className="mt-2 text-muted-foreground">{t(lang, "help_photo_intro")}</p>
        <div className="mt-5 grid items-center gap-6 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          <div className="flex justify-center">
            <PhotoGuideArt label={t(lang, "help_illustration")} />
          </div>
          <Steps lang={lang} steps={PHOTO_STEPS} />
        </div>
        <p className="mt-5 border-t-2 border-rule pt-3 font-bold">{t(lang, "help_grow")}</p>
      </section>

      <section className="label-box p-5 sm:p-7" aria-labelledby="help-faq" data-testid="help-faq">
        <h2 id="help-faq" className="label-title mb-4 text-2xl">
          {t(lang, "faq_title")}
        </h2>
        <div className="space-y-4">
          {FAQ_KEYS.map(([question, answer]) => (
            <div key={question}>
              <h3 className="font-bold leading-snug">{t(lang, question)}</h3>
              <p className="mt-0.5 leading-snug text-muted-foreground">
                {t(lang, answer, { price: PRO_PRICE[lang] })}
              </p>
            </div>
          ))}
        </div>
      </section>

      <Link
        {...homeLink(lang)}
        className="flex w-full items-center justify-center rounded-md border-2 border-rule bg-primary px-6 py-4 text-lg font-extrabold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
      >
        {t(lang, "help_cta")}
      </Link>
    </div>
  );
}
