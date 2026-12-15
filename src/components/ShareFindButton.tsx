import { Share2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { t, type Lang } from "@/lib/i18n";
import { renderShareCard } from "@/lib/share-card";
import { sharePageUrl } from "@/lib/share";
import type { ScanResult } from "@/lib/scoring";

/**
 * "Share this find": makes a 9:16 picture of the score for Stories and chats. The picture is
 * prepared while the page is open, because phones only allow sharing right after a tap.
 */
export function ShareFindButton({
  lang,
  data,
  pathname,
  className,
}: {
  lang: Lang;
  data: ScanResult;
  pathname: string;
  className: string;
}) {
  const [state, setState] = useState<"idle" | "busy" | "saved" | "error">("idle");
  const ready = useRef<{ key: string; file: Promise<File> } | null>(null);
  const { product, score, grade, factors } = data;

  const make = () => {
    const key = `${product.ean}|${lang}|${score}|${product.name}|${product.brand}`;
    if (ready.current?.key === key) return ready.current.file;
    const findings = [...factors]
      .sort((a, b) => Math.abs(b.points) - Math.abs(a.points))
      .slice(0, 3)
      .map((f) => ({ good: f.points > 0, text: f.label }));
    const file = renderShareCard({
      name: product.name,
      brand: product.brand,
      score,
      grade,
      gradeLabel: t(lang, `grade_${grade}`),
      scoreLabel: t(lang, "score"),
      findingsTitle: t(lang, "share_card_findings"),
      findings,
      cta: t(lang, "scan_cta"),
      imageUrl: product.image,
    }).then((blob) => new File([blob], `scan-and-score-${product.ean}.png`, { type: "image/png" }));
    file.catch(() => {
      if (ready.current?.file === file) ready.current = null;
    });
    ready.current = { key, file };
    return file;
  };

  useEffect(() => {
    void make().catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product.ean, lang, score, grade, product.name, product.brand]);

  const share = async () => {
    setState("busy");
    try {
      const file = await make();
      const text = t(lang, "share_card_text", { name: product.name, score });
      const url = sharePageUrl(pathname);
      if (navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ files: [file], text, url });
          setState("idle");
          return;
        } catch (error) {
          // Closing the share sheet is not an error; any other failure falls back to saving.
          if (error instanceof DOMException && error.name === "AbortError") return setState("idle");
        }
      }
      const link = document.createElement("a");
      link.href = URL.createObjectURL(file);
      link.download = file.name;
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
      setState("saved");
    } catch {
      setState("error");
    }
  };

  return (
    <div className="sm:col-span-2">
      <button
        type="button"
        onClick={() => void share()}
        disabled={state === "busy"}
        className={className}
        data-testid="share-find"
      >
        <Share2 className="size-5 shrink-0" aria-hidden="true" />
        {t(lang, state === "busy" ? "share_find_busy" : "share_find_btn")}
      </button>
      <p
        role={state === "error" ? "alert" : "status"}
        className={`mt-2 text-sm font-semibold empty:hidden ${state === "error" ? "text-destructive" : ""}`}
      >
        {state === "saved"
          ? t(lang, "share_find_saved")
          : state === "error"
            ? t(lang, "share_find_error")
            : ""}
      </p>
    </div>
  );
}
