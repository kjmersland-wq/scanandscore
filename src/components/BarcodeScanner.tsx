import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { normalizeEan } from "@/lib/ean";
import { t, type Lang } from "@/lib/i18n";

interface NativeDetector {
  detect(source: HTMLVideoElement): Promise<{ rawValue: string }[]>;
}
type NativeDetectorCtor = new (options: { formats: string[] }) => NativeDetector;

/**
 * Full-screen camera scanner. Uses the browser's built-in barcode reader where it exists and
 * falls back to ZXing elsewhere. Mounted only while open, so the camera stops when it closes.
 */
export function BarcodeScanner({
  lang,
  onDetected,
  onClose,
}: {
  lang: Lang;
  onDetected: (ean: string) => void;
  onClose: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const onDetectedRef = useRef(onDetected);
  onDetectedRef.current = onDetected;
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    let stopped = false;
    let frame = 0;
    let stream: MediaStream | undefined;
    let zxing: { stop(): void } | undefined;

    const report = (raw: string) => {
      const ean = normalizeEan(raw);
      if (!ean || stopped) return false;
      stopped = true;
      onDetectedRef.current(ean);
      return true;
    };
    const constraints = { video: { facingMode: "environment" }, audio: false };

    void (async () => {
      try {
        const Native = (window as unknown as { BarcodeDetector?: NativeDetectorCtor })
          .BarcodeDetector;
        if (Native) {
          stream = await navigator.mediaDevices.getUserMedia(constraints);
          if (stopped) return stream.getTracks().forEach((track) => track.stop());
          video.srcObject = stream;
          await video.play();
          const detector = new Native({ formats: ["ean_13", "ean_8", "upc_a"] });
          const tick = async () => {
            if (stopped) return;
            try {
              const codes = await detector.detect(video);
              if (codes.some((code) => report(code.rawValue))) return;
            } catch {
              // A frame that cannot be read yet: try the next one.
            }
            frame = requestAnimationFrame(() => void tick());
          };
          void tick();
        } else {
          const { BrowserMultiFormatReader } = await import("@zxing/browser");
          const controls = await new BrowserMultiFormatReader().decodeFromConstraints(
            constraints,
            video,
            (result) => {
              if (result) report(result.getText());
            },
          );
          if (stopped) controls.stop();
          else zxing = controls;
        }
      } catch {
        if (!stopped) setFailed(true);
      }
    })();

    return () => {
      stopped = true;
      cancelAnimationFrame(frame);
      stream?.getTracks().forEach((track) => track.stop());
      zxing?.stop();
    };
  }, []);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t(lang, "scan_cta")}
      className="fixed inset-0 z-50 flex flex-col bg-foreground text-background"
    >
      <div className="flex items-center justify-between gap-3 p-4">
        <p className="min-w-0 font-bold">{t(lang, "scanning")}</p>
        <button
          type="button"
          onClick={onClose}
          aria-label={t(lang, "close")}
          className="shrink-0 cursor-pointer rounded-md border-2 border-background p-2 focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-accent"
        >
          <X className="size-5" />
        </button>
      </div>
      <div className="relative flex-1 overflow-hidden">
        <video ref={videoRef} playsInline muted className="size-full object-cover" />
        {failed ? (
          <p role="alert" className="absolute inset-0 flex items-center justify-center bg-foreground p-8 text-center text-lg">
            {t(lang, "camera_error")}
          </p>
        ) : (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="flex h-28 w-72 max-w-[80%] items-center rounded-md border-4 border-accent">
              <div className="animate-scan-line h-0.5 w-full bg-accent" />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
