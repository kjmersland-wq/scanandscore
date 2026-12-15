import { t, type Lang } from "@/lib/i18n";
import { useSalesEnabled } from "@/lib/pro";

/** Marks a Pro feature. While sales are off it is open to everyone, and the badge says so. */
export function ProBadge({ lang }: { lang: Lang }) {
  const sales = useSalesEnabled();
  return (
    <span className="ml-2 inline-flex items-center gap-1.5 align-middle font-mono text-xs font-semibold uppercase">
      <span className="rounded-sm border-2 border-rule bg-secondary px-1.5 py-0.5">
        {t(lang, "pro_badge")}
      </span>
      {!sales && (
        <span className="font-sans normal-case text-muted-foreground">
          {t(lang, "pro_launch_open")}
        </span>
      )}
    </span>
  );
}
