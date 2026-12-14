import { Link } from "@tanstack/react-router";
import { t, type Lang } from "@/lib/i18n";
import { homeLink } from "@/lib/paths";

export function ProLockNotice({ lang }: { lang: Lang }) {
  return (
    <p
      role="status"
      className="mt-2 rounded-md border-2 border-rule bg-card px-3 py-2 text-sm font-semibold"
    >
      {t(lang, "pro_locked")}{" "}
      <Link {...homeLink(lang)} hash="plans" className="underline underline-offset-2">
        {t(lang, "pro_see")}
      </Link>
    </p>
  );
}
