import { useQuery } from "@tanstack/react-query";
import { getBillingStatus } from "./billing.functions";
import { FREE_GOAL, type Goal } from "./scoring";
import { proSource, type ProSource } from "./pro-source";
import { useContribProUntil, useLicense, useProUnlocked, useSalesFlag } from "./storage";

/** The code unlock exists only in the Norwegian edition. */
export const canUnlockPro = (lang: string) => lang === "no";

/** Until payment is set up (salesOpen false), the finished Pro features are open to everyone. */
export function hasProAccess(unlocked: boolean, openToAll: boolean) {
  return openToAll || unlocked;
}

export const billingQueryOptions = {
  queryKey: ["billing"],
  queryFn: () => getBillingStatus(),
  staleTime: 5 * 60_000,
  retry: false,
};

/** Whether Pro is for sale. Falls back to the last answer, so the lock holds offline too. */
export function useSalesEnabled(): boolean {
  const remembered = useSalesFlag();
  return useQuery(billingQueryOptions).data?.enabled ?? remembered;
}

/**
 * Where this device's Pro comes from: a payment, the family login or free time earned by adding
 * products. They never conflict: any one of them is enough, and a payment is never shortened by
 * the others. Null without Pro.
 */
export function useProSource(): ProSource | null {
  const family = useProUnlocked();
  const licensed = useLicense() !== null;
  const contribUntil = useContribProUntil();
  return proSource({ licensed, family, contribUntil, now: Date.now() });
}

export function useHasPro() {
  const source = useProSource();
  const sales = useSalesEnabled();
  return hasProAccess(source !== null, !sales);
}

/** The goal that actually applies: the Pro goals fall back to the free one without Pro. */
export function useAllowedGoal(goal: Goal): Goal {
  return useHasPro() ? goal : FREE_GOAL;
}
