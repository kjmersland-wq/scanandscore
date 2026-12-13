import { useLocation, useRouter } from "@tanstack/react-router";
import { HTML_LANG, LANGS, LANG_LABEL, LANG_NAME, t, type Lang } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { languagePath } from "@/lib/paths";

/** Same page, other language: swaps the first URL segment. */
export function LanguageSwitcher({ current }: { current: Lang }) {
  const location = useLocation();
  const router = useRouter();
  const rest = location.pathname.replace(/^\/(pl|no|de|en)(?=\/|$)/, "").replace(/\/$/, "");

  return (
    <nav aria-label={t(current, "language")} className="flex rounded-md border-2 border-rule">
      {LANGS.map((lang) => {
        const href = `${languagePath(lang, rest)}${location.searchStr}`;
        return (
          <a
            key={lang}
            href={href}
            hrefLang={HTML_LANG[lang]}
            title={LANG_NAME[lang]}
            aria-current={lang === current ? "true" : undefined}
            onClick={(event) => {
              if (event.metaKey || event.ctrlKey || event.shiftKey) return;
              event.preventDefault();
              router.history.push(href);
            }}
            className={cn(
              "px-2 py-1 font-mono text-xs font-semibold transition-colors first:rounded-l-[3px] last:rounded-r-[3px] focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring",
              lang === current ? "bg-foreground text-background" : "hover:bg-secondary",
            )}
          >
            {LANG_LABEL[lang]}
          </a>
        );
      })}
    </nav>
  );
}
