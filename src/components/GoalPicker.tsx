import { useState } from "react";
import { ProLockNotice } from "@/components/ProLockNotice";
import { t, type Lang } from "@/lib/i18n";
import { useHasPro } from "@/lib/pro";
import { FREE_GOAL, GOALS, type Goal } from "@/lib/scoring";
import { cn } from "@/lib/utils";

export function GoalPicker({
  lang,
  value,
  onChange,
}: {
  lang: Lang;
  value: Goal;
  onChange: (goal: Goal) => void;
}) {
  const hasPro = useHasPro();
  const [blocked, setBlocked] = useState(false);
  return (
    <>
    <div role="radiogroup" aria-label={t(lang, "goal_title")} className="grid gap-2 sm:grid-cols-3">
      {GOALS.map((goal) => {
        const active = goal === value;
        return (
          <button
            key={goal}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => {
              const locked = goal !== FREE_GOAL && !hasPro;
              setBlocked(locked);
              if (!locked) onChange(goal);
            }}
            className={cn(
              "cursor-pointer rounded-md border-2 p-3 text-left transition-colors focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring",
              active
                ? "border-rule bg-primary text-primary-foreground"
                : "border-border bg-card hover:border-rule",
            )}
          >
            <span className="flex items-center justify-between gap-2">
              <span className="min-w-0 font-bold leading-tight">{t(lang, `goal_${goal}`)}</span>
              {goal !== FREE_GOAL && (
                <span className="shrink-0 rounded-sm bg-accent px-1.5 py-0.5 font-mono text-[10px] font-semibold text-accent-foreground">
                  PRO
                </span>
              )}
            </span>
            <span
              className={cn(
                "mt-1 block text-sm leading-snug",
                active ? "text-primary-foreground/85" : "text-muted-foreground",
              )}
            >
              {t(lang, `goal_${goal}_desc`)}
            </span>
          </button>
        );
      })}
    </div>
    {blocked && !hasPro && <ProLockNotice lang={lang} />}
    </>
  );
}
