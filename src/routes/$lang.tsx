import { createFileRoute, Link, notFound, Outlet } from "@tanstack/react-router";
import { useEffect } from "react";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { Logo } from "@/components/Logo";
import { isLang, t } from "@/lib/i18n";
import { setStoredLang, useShelf } from "@/lib/storage";
import { useLang } from "@/lib/use-lang";

export const Route = createFileRoute("/$lang")({
  beforeLoad: ({ params }) => {
    if (!isLang(params.lang)) throw notFound();
  },
  component: LangLayout,
});

const navLink =
  "border-b-4 border-transparent px-1 py-2 font-bold transition-colors hover:border-border focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring";
const navActive = { className: "border-rule!" };

function LangLayout() {
  const lang = useLang();
  const shelf = useShelf();
  useEffect(() => setStoredLang(lang), [lang]);

  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b-2 border-rule bg-card">
        <div className="mx-auto flex w-full max-w-3xl items-center justify-between gap-3 px-4 pt-3">
          <Link to="/$lang" params={{ lang }} aria-label="Scan & Score" className="min-w-0">
            <Logo />
          </Link>
          <div className="shrink-0">
            <LanguageSwitcher current={lang} />
          </div>
        </div>
        <nav className="mx-auto flex w-full max-w-3xl gap-5 px-4 pt-1">
          <Link
            to="/$lang"
            params={{ lang }}
            activeOptions={{ exact: true }}
            activeProps={navActive}
            className={navLink}
          >
            {t(lang, "nav_scan")}
          </Link>
          <Link to="/$lang/compare" params={{ lang }} activeProps={navActive} className={navLink}>
            {t(lang, "nav_compare")}
            {shelf.length > 0 && (
              <span className="ml-1.5 rounded-sm bg-accent px-1.5 py-0.5 font-mono text-xs text-accent-foreground">
                {shelf.length}
              </span>
            )}
          </Link>
        </nav>
      </header>
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-6">
        <Outlet />
      </main>
      <footer className="border-t-2 border-rule">
        <p className="mx-auto max-w-3xl px-4 py-5 text-sm text-muted-foreground">
          {t(lang, "footer")}
        </p>
      </footer>
    </div>
  );
}
