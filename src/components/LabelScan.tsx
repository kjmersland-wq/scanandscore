import { ProBadge } from "@/components/ProBadge";
import { useServerFn } from "@tanstack/react-start";
import { Camera } from "lucide-react";
import { useRef, useState } from "react";
import { FilterResult } from "@/components/PersonalFilters";
import { ScoreGauge } from "@/components/ScoreGauge";
import { photoToJpeg } from "@/lib/contribute";
import { scoreLabelPhoto } from "@/lib/contribute.functions";
import { GRADE_CHIP } from "@/lib/grade";
import { t, type Lang } from "@/lib/i18n";
import type { Goal, ScanResult } from "@/lib/scoring";
import { cn } from "@/lib/utils";

type State =
  | { step: "idle" }
  | { step: "reading" }
  | { step: "error"; message: "label_busy" | "label_unreadable" | "label_failed" }
  | { step: "done"; result: ScanResult };

/** Pro: a score from a photo of the ingredient list, for products without a barcode. */
export function LabelScan({ lang, goal }: { lang: Lang; goal: Goal }) {
  const score = useServerFn(scoreLabelPhoto);
  const input = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<State>({ step: "idle" });

  const onPhoto = async (file: File | undefined) => {
    if (!file) return;
    setState({ step: "reading" });
    try {
      const label = await photoToJpeg(file, 1400, 0.82);
      const answer = await score({ data: { lang, goal, label } });
      if (answer.ok) return setState({ step: "done", result: answer.result });
      setState({
        step: "error",
        message:
          answer.reason === "busy"
            ? "label_busy"
            : answer.reason === "unreadable"
              ? "label_unreadable"
              : "label_failed",
      });
    } catch {
      setState({ step: "error", message: "label_failed" });
    }
  };

  const result = state.step === "done" ? state.result : null;
  return (
    <section data-testid="label-scan" aria-labelledby="label-title" className="label-box p-5">
      <h2 id="label-title" className="label-title text-2xl">
        {t(lang, "label_title")}
        <ProBadge lang={lang} />
      </h2>
      <p className="mt-1 text-muted-foreground">{t(lang, "label_intro")}</p>
      <input
        ref={input}
        type="file"
        accept="image/*"
        capture="environment"
        data-testid="label-input"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(event) => {
          void onPhoto(event.target.files?.[0]);
          event.target.value = "";
        }}
      />
      <button
        type="button"
        disabled={state.step === "reading"}
        onClick={() => input.current?.click()}
        className="mt-4 flex w-full cursor-pointer items-center justify-center gap-2 rounded-md border-2 border-rule bg-card px-5 py-3 font-extrabold transition-colors hover:bg-secondary focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring disabled:cursor-wait disabled:opacity-60"
      >
        <Camera className="size-5 shrink-0" aria-hidden="true" />
        {state.step === "reading"
          ? t(lang, "label_reading")
          : t(lang, result ? "label_again" : "label_btn")}
      </button>
      {state.step === "error" && (
        <p role="alert" className="mt-3 text-sm font-semibold text-destructive">
          {t(lang, state.message)}
        </p>
      )}
      {result && (
        <div data-testid="label-result" className="mt-5 space-y-4 border-t-2 border-rule pt-4">
          <h3 className="font-bold">{result.product.name || t(lang, "label_unnamed")}</h3>
          <div className="flex flex-col items-center">
            <ScoreGauge
              score={result.score}
              grade={result.grade}
              label={t(lang, "score")}
              className="w-full max-w-60"
            />
            <p
              className={cn(
                "mt-3 rounded-sm px-3 py-1.5 text-lg font-extrabold",
                GRADE_CHIP[result.grade],
              )}
            >
              {t(lang, `grade_${result.grade}`)}
            </p>
          </div>
          <FilterResult lang={lang} product={result.product} />
          <ul className="divide-y divide-border rounded-md border-2 border-rule bg-card">
            {result.factors.map((factor) => (
              <li
                key={factor.id}
                className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 px-3 py-2.5"
              >
                <span
                  className={cn(
                    "w-12 rounded-sm py-0.5 text-center font-mono text-sm font-semibold",
                    factor.points > 0 ? GRADE_CHIP.great : GRADE_CHIP.avoid,
                  )}
                >
                  {factor.points > 0 ? `+${factor.points}` : `−${Math.abs(factor.points)}`}
                </span>
                <span className="min-w-0">{factor.label}</span>
              </li>
            ))}
          </ul>
          <p className="text-sm text-muted-foreground">{t(lang, "label_note")}</p>
        </div>
      )}
    </section>
  );
}
