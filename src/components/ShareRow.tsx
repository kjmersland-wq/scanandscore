import { useLocation } from "@tanstack/react-router";
import { useState } from "react";
import { t, type Lang } from "@/lib/i18n";
import { SHARE_NETWORKS, shareLink, sharePageUrl } from "@/lib/share";

const chip =
  "cursor-pointer rounded-md border-2 border-rule bg-card px-3 py-1.5 text-sm font-bold text-foreground transition-colors hover:bg-secondary focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring";

export function ShareRow({ lang }: { lang: Lang }) {
  const pathname = useLocation({ select: (location) => location.pathname });
  const [copied, setCopied] = useState(false);
  const url = sharePageUrl(pathname);
  const text = t(lang, "meta_title");

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section aria-labelledby="share-title" className="border-t-2 border-rule bg-card">
      <div className="mx-auto w-full max-w-3xl px-4 py-4">
        <h2 id="share-title" className="text-sm font-bold">
          {t(lang, "share_title")}
        </h2>
        <ul className="mt-2 flex flex-wrap gap-2">
          {SHARE_NETWORKS.map((network) => (
            <li key={network}>
              <a
                href={shareLink(network, url, text)}
                target="_blank"
                rel="noopener noreferrer"
                className={`inline-block ${chip}`}
              >
                {network}
              </a>
            </li>
          ))}
          <li>
            <button type="button" onClick={() => void copy()} className={chip}>
              {t(lang, copied ? "share_copied" : "share_copy")}
            </button>
          </li>
        </ul>
      </div>
    </section>
  );
}
