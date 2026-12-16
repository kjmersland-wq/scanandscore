import { Link } from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";
import { InstallHint } from "@/components/InstallHint";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { Logo } from "@/components/Logo";
import { ShareRow } from "@/components/ShareRow";
import { ProUnlockFromUrl } from "@/components/ProUnlock";
import { ProSync } from "@/components/ProLicense";
import { canUnlockPro } from "@/lib/pro";
import { SHARES_SCANS } from "@/lib/collect";
import { HAS_ANALYTICS } from "@/lib/analytics";
import { isLang, t } from "@/lib/i18n";
import { setStoredLang, useShelf } from "@/lib/storage";
import { useLang } from "@/lib/use-lang";

import { homeLink, compareLink, helpLink } from "@/lib/paths";
const navLink =
  "border-b-4 border-transparent px-1 py-2 font-bold transition-colors hover:border-border focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring";
const navActive = { className: "border-rule!" };

export function SiteLayout({ children }: { children: ReactNode }) {
  const lang = useLang();
  const shelf = useShelf();
  useEffect(() => setStoredLang(lang), [lang]);

  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b-2 border-rule bg-card">
        <div className="mx-auto flex w-full max-w-3xl items-center justify-between gap-3 px-4 pt-3">
          <Link {...homeLink(lang)} aria-label="Scan & Score" className="min-w-0">
            <Logo />
          </Link>
          <div className="shrink-0">
            <LanguageSwitcher current={lang} />
          </div>
        </div>
        <nav className="mx-auto flex w-full max-w-3xl gap-5 px-4 pt-1">
          <Link
            {...homeLink(lang)}
            activeOptions={{ exact: true }}
            activeProps={navActive}
            className={navLink}
          >
            {t(lang, "nav_scan")}
          </Link>
          <Link {...compareLink(lang)} activeProps={navActive} className={navLink}>
            {t(lang, "nav_compare")}
            {shelf.length > 0 && (
              <span className="ml-1.5 rounded-sm bg-accent px-1.5 py-0.5 font-mono text-xs text-accent-foreground">
                {shelf.length}
              </span>
            )}
          </Link>
          <Link {...helpLink(lang)} activeProps={navActive} className={navLink}>
            {t(lang, "nav_help")}
          </Link>
        </nav>
      </header>
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-6">
        <ProSync lang={lang} />
        {canUnlockPro(lang) && <ProUnlockFromUrl />}
        {children}
      </main>
      <ShareRow lang={lang} />
      <footer className="border-t-2 border-rule">
        <p className="mx-auto max-w-3xl px-4 py-5 text-sm text-muted-foreground">
          {t(lang, "footer")}
          {SHARES_SCANS && <> {t(lang, "footer_shared")}</>}
          {HAS_ANALYTICS && <> {t(lang, "footer_stats")}</>}
        </p>
        <p className="mx-auto max-w-3xl px-4 pb-5 text-sm text-muted-foreground">
          {t(lang, "footer_owner")}
        </p>
      </footer>
      <InstallHint lang={lang} />
    </div>
  );
}
