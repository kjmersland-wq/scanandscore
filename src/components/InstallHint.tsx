import { Share, X } from "lucide-react";
import { useEffect, useState } from "react";
import { t, type Lang } from "@/lib/i18n";
import { closeInstallHint, useInstallHint } from "@/lib/storage";

interface InstallPrompt extends Event {
  prompt: () => Promise<void>;
}
type Platform = "ios" | "android" | null;

/** Phones only: iOS has no install prompt, Android may offer one. Everything else gets no banner. */
export function detectPlatform(userAgent: string, touchPoints: number): Platform {
  if (/iPhone|iPad|iPod/.test(userAgent)) return "ios";
  // iPadOS 13+ calls itself a Mac but has a touch screen.
  if (/Macintosh/.test(userAgent) && touchPoints > 1) return "ios";
  if (/Android/.test(userAgent)) return "android";
  return null;
}

const isInstalled = () =>
  window.matchMedia("(display-mode: standalone)").matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

/** A small, closable banner after the first finished scan: use Scan & Score as an app in the shop. */
export function InstallHint({ lang }: { lang: Lang }) {
  const state = useInstallHint();
  const [platform, setPlatform] = useState<Platform>(null);
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null);

  useEffect(() => {
    if (isInstalled()) {
      if (state === "pending") closeInstallHint();
      return;
    }
    setPlatform(detectPlatform(navigator.userAgent, navigator.maxTouchPoints));
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setPrompt(event as InstallPrompt);
    };
    const onInstalled = () => closeInstallHint();
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, [state]);

  if (state !== "pending" || platform === null) return null;

  return (
    <aside
      data-testid="install-hint"
      aria-label={t(lang, "install_btn")}
      className="fixed inset-x-0 bottom-0 z-40 border-t-2 border-rule bg-card px-4 py-3 shadow-[0_-4px_12px_rgb(0_0_0/0.08)]"
    >
      <div className="mx-auto flex w-full max-w-3xl items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="font-semibold leading-snug">
            {t(lang, platform === "ios" ? "install_ios" : "install_android")}
            {platform === "ios" && (
              <Share className="ml-1.5 inline size-4 align-text-bottom" aria-hidden="true" />
            )}
          </p>
          {platform === "android" &&
            (prompt ? (
              <button
                type="button"
                onClick={() => {
                  void prompt.prompt().finally(() => closeInstallHint());
                }}
                className="mt-2 cursor-pointer rounded-md border-2 border-rule bg-primary px-4 py-2 font-extrabold text-primary-foreground focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
              >
                {t(lang, "install_btn")}
              </button>
            ) : (
              <p className="mt-1 text-sm text-muted-foreground">
                {t(lang, "install_android_menu")}
              </p>
            ))}
        </div>
        <button
          type="button"
          onClick={closeInstallHint}
          aria-label={t(lang, "install_close")}
          className="-m-2 shrink-0 cursor-pointer rounded-md p-2 hover:bg-secondary focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
        >
          <X className="size-5" aria-hidden="true" />
        </button>
      </div>
    </aside>
  );
}
