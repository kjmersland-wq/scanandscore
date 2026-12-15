import { Link, useParams, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { useEffect } from "react";
import { ContributeProduct } from "@/components/ContributeProduct";
import { CAN_CONTRIBUTE } from "@/lib/contribute";
import { normalizeEan } from "@/lib/ean";
import { t } from "@/lib/i18n";
import { reportLovableError } from "@/lib/lovable-error-reporting";
import { useLang } from "@/lib/use-lang";
import { homeLink } from "@/lib/paths";

const primaryButton =
  "inline-flex cursor-pointer items-center justify-center rounded-md border-2 border-rule bg-primary px-5 py-3 font-bold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring";

export function RouteError({ error, reset }: ErrorComponentProps) {
  const lang = useLang();
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "route_error_component" });
  }, [error]);
  return (
    <div className="label-box p-6 text-center">
      <h1 className="label-title text-3xl">{t(lang, "err_title")}</h1>
      <p className="mt-3 text-muted-foreground">{t(lang, "err_text")}</p>
      <button
        type="button"
        className={`${primaryButton} mt-6`}
        onClick={() => {
          void router.invalidate();
          reset();
        }}
      >
        {t(lang, "retry")}
      </button>
    </div>
  );
}

export function ProductNotFound() {
  const lang = useLang();
  const params = useParams({ strict: false });
  const ean = normalizeEan(params.ean ?? "");
  // A valid barcode that nobody has added yet: let the visitor add it.
  if (ean && CAN_CONTRIBUTE) return <ContributeProduct ean={ean} />;
  return (
    <div className="label-box p-6 text-center">
      <h1 className="label-title text-3xl">{t(lang, "nf_title")}</h1>
      <p className="mt-3 text-muted-foreground">{t(lang, "nf_text", { v: params.ean ?? "" })}</p>
      <Link {...homeLink(lang)} className={`${primaryButton} mt-6`}>
        {t(lang, "scan_another")}
      </Link>
    </div>
  );
}
