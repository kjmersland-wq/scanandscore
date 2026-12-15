import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import {
  CAN_CONTRIBUTE,
  claimReward,
  claimableTier,
  fetchRewards,
  nextTier,
  rewardsQueryOptions,
} from "@/lib/contribute";
import { t, type Lang } from "@/lib/i18n";
import { useProSource } from "@/lib/pro";
import { formatDate, formatDuration } from "@/lib/reward-format";
import { setContribProUntil, useContribProUntil } from "@/lib/storage";

/** Which Pro this device has, in words: a payment, the family login or free time from contributions. */
export function ProSourceLine({ lang }: { lang: Lang }) {
  const source = useProSource();
  const until = useContribProUntil();
  if (source === null) return null;
  return (
    <p data-testid="pro-source" data-source={source} className="font-bold">
      {t(lang, `pro_src_${source}`, { date: formatDate(lang, until) })}
    </p>
  );
}

/**
 * "Pro for contributions": progress towards the next reward and the button that activates
 * the free Pro time the API says this device has earned. The API does the counting.
 */
export function ProRewards({ lang, compact = false }: { lang: Lang; compact?: boolean }) {
  const queryClient = useQueryClient();
  const rewards = useQuery({ ...rewardsQueryOptions, enabled: CAN_CONTRIBUTE }).data ?? null;
  const stored = useContribProUntil();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  // Free time the API confirmed (for example claimed earlier in this browser) is kept on this device.
  useEffect(() => {
    if (rewards?.proUntil && rewards.proUntil > stored) setContribProUntil(rewards.proUntil);
  }, [rewards?.proUntil, stored]);

  if (!CAN_CONTRIBUTE) return null;
  const claimable = rewards ? claimableTier(rewards) : null;
  const next = rewards ? nextTier(rewards) : null;

  const claim = async () => {
    if (!rewards || busy) return;
    setBusy(true);
    setFailed(false);
    // Every reached reward that is not claimed yet, so a higher level never loses a lower one.
    let latest = null;
    for (const tier of rewards.tiers.filter((x) => x.reached && !x.claimed)) {
      latest = await claimReward(tier.need);
      if (!latest) break;
    }
    if (latest?.proUntil) {
      setContribProUntil(latest.proUntil);
      await queryClient.invalidateQueries({ queryKey: rewardsQueryOptions.queryKey });
    } else {
      setFailed(true);
    }
    setBusy(false);
  };

  const body = (
    <>
      {!compact && <p className="mt-2 text-muted-foreground">{t(lang, "reward_intro")}</p>}
      {rewards && (
        <div className="mt-3 space-y-3">
          <p data-testid="reward-progress" className="font-semibold">
            {next
              ? t(lang, "reward_progress", {
                  count: rewards.count,
                  left: next.need - rewards.count,
                  reward: formatDuration(lang, next.days),
                })
              : t(lang, "reward_all", { count: rewards.count })}
          </p>
          {claimable && (
            <button
              type="button"
              data-testid="reward-claim"
              onClick={() => void claim()}
              disabled={busy}
              className="w-full cursor-pointer rounded-md border-2 border-rule bg-primary px-5 py-3 font-extrabold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring disabled:cursor-default disabled:opacity-60"
            >
              {busy
                ? t(lang, "reward_claiming")
                : t(lang, "reward_claim", {
                    count: rewards.count,
                    reward: formatDuration(
                      lang,
                      rewards.tiers
                        .filter((x) => x.reached && !x.claimed)
                        .reduce((sum, x) => sum + x.days, 0),
                    ),
                  })}
            </button>
          )}
          {failed && (
            <p role="alert" className="text-sm font-semibold text-destructive">
              {t(lang, "reward_error")}
            </p>
          )}
        </div>
      )}
      {compact && (
        <div className="mt-3 empty:hidden">
          <ProSourceLine lang={lang} />
        </div>
      )}
    </>
  );

  if (compact)
    return (
      <div data-testid="pro-rewards" className="mt-5 border-t-2 border-rule pt-4 text-left">
        {body}
      </div>
    );
  return (
    <section
      aria-labelledby="rewards-title"
      data-testid="pro-rewards"
      className="label-box mt-4 p-5"
    >
      <h3 id="rewards-title" className="label-title text-2xl">
        {t(lang, "reward_title")}
      </h3>
      {body}
    </section>
  );
}
