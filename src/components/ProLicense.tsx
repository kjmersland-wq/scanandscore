import { useMutation, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { checkLicense, redeemCheckout } from "@/lib/billing.functions";
import { t, type Lang } from "@/lib/i18n";
import { billingQueryOptions } from "@/lib/pro";
import { setLicense, setSalesFlag, useLicense } from "@/lib/storage";

const RECHECK_AFTER = 24 * 60 * 60 * 1000;
/** A device that cannot reach Polar keeps Pro this long after the last confirmation. */
const OFFLINE_GRACE = 30 * 24 * 60 * 60 * 1000;
const ATTEMPTS = 6;
const WAIT_MS = 2000;

function useActivateKey() {
  const check = useServerFn(checkLicense);
  return useMutation({
    mutationFn: async (key: string) => {
      const { state } = await check({ data: { key } });
      if (state === "valid") setLicense({ key, checkedAt: Date.now() });
      return state;
    },
  });
}

/**
 * Mounted on every page: remembers whether Pro is for sale, activates the key after checkout
 * (?pro=success&checkout_id=) or from the welcome mail (#license=), and re-checks a stored key once a day.
 */
export function ProSync({ lang }: { lang: Lang }) {
  const sales = useQuery(billingQueryOptions).data?.enabled;
  const license = useLicense();
  const redeem = useServerFn(redeemCheckout);
  const check = useServerFn(checkLicense);
  const [status, setStatus] = useState<
    "pro_activating" | "pro_active" | "pro_pending" | "pro_unconfirmed" | "pro_key_invalid" | null
  >(null);
  const handled = useRef(false);
  const rechecked = useRef<string | null>(null);

  useEffect(() => {
    if (sales !== undefined) setSalesFlag(sales);
  }, [sales]);

  useEffect(() => {
    if (handled.current) return;
    const url = new URL(window.location.href);
    const checkoutId = url.searchParams.get("checkout_id");
    const hash = new URLSearchParams(url.hash.slice(1));
    const key = hash.get("license");
    // The address alone proves nothing: Pro is only activated once Polar confirms the checkout.
    const returned = url.searchParams.get("pro") === "success";
    if (!checkoutId && !key && !returned) return;
    handled.current = true;
    url.searchParams.delete("checkout_id");
    url.searchParams.delete("pro");
    if (key) url.hash = "";
    window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
    if (!checkoutId && !key) return setStatus("pro_unconfirmed");
    setStatus("pro_activating");

    const activate = async () => {
      if (key) {
        const { state } = await check({ data: { key } });
        if (state !== "valid") return setStatus("pro_key_invalid");
        setLicense({ key, checkedAt: Date.now() });
        return setStatus("pro_active");
      }
      // Polar may need a few seconds to create the key after the payment.
      for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
        const result = await redeem({ data: { checkoutId: checkoutId! } });
        if (result.status === "ok") {
          setLicense({ key: result.key, checkedAt: Date.now() });
          return setStatus("pro_active");
        }
        if (result.status === "invalid") return setStatus(returned ? "pro_unconfirmed" : null);
        await new Promise((resolve) => setTimeout(resolve, WAIT_MS));
      }
      setStatus("pro_pending");
    };
    // An error also means payments are not set up on the server, so promise nothing.
    void activate().catch(() => setStatus(key ? "pro_key_invalid" : "pro_unconfirmed"));
  }, [check, redeem]);

  useEffect(() => {
    if (!sales || !license || Date.now() - license.checkedAt < RECHECK_AFTER) return;
    // Once per visit: an unreachable Polar must not cause a request on every render.
    if (rechecked.current === license.key) return;
    rechecked.current = license.key;
    const drop = () => {
      if (Date.now() - license.checkedAt > OFFLINE_GRACE) setLicense(null);
    };
    check({ data: { key: license.key } })
      .then(({ state }) => {
        if (state === "valid") setLicense({ key: license.key, checkedAt: Date.now() });
        else if (state === "invalid") setLicense(null);
        else drop();
      })
      .catch(drop);
  }, [sales, license, check]);

  if (!status) return null;
  return (
    <p
      role="status"
      className="mb-4 rounded-md border-2 border-rule bg-card px-3 py-2 text-sm font-semibold"
    >
      {t(lang, status)}
    </p>
  );
}

/** For a second device or a cleared browser. */
export function LicenseForm({ lang }: { lang: Lang }) {
  const activate = useActivateKey();
  const [key, setKey] = useState("");
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (key.trim()) activate.mutate(key.trim());
  };

  return (
    <details className="mt-3 text-sm">
      <summary className="cursor-pointer rounded-sm py-1 font-semibold focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring">
        {t(lang, "pro_have_key")}
      </summary>
      <form onSubmit={submit} className="mt-2">
        <label htmlFor="license-key" className="font-semibold">
          {t(lang, "pro_key_label")}
        </label>
        <div className="mt-1.5 grid grid-cols-[minmax(0,1fr)_auto] gap-2">
          <input
            id="license-key"
            autoComplete="off"
            value={key}
            onChange={(event) => setKey(event.target.value)}
            className="min-w-0 rounded-md border-2 border-input bg-background px-3 py-2 font-mono focus-visible:border-rule focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
          />
          <button
            type="submit"
            disabled={activate.isPending}
            className="cursor-pointer rounded-md border-2 border-rule bg-card px-4 font-bold transition-colors hover:bg-secondary focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring disabled:opacity-60"
          >
            {t(lang, "pro_key_btn")}
          </button>
        </div>
        <p role="alert" className="mt-2 font-semibold text-destructive empty:hidden">
          {activate.data === "invalid" ? t(lang, "pro_key_invalid") : ""}
          {activate.isError || activate.data === "unknown" ? t(lang, "pro_key_error") : ""}
        </p>
      </form>
    </details>
  );
}
