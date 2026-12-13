import { createFileRoute, redirect } from "@tanstack/react-router";
import { isLang, pickLang } from "@/lib/i18n";
import { getPreferredLang } from "@/lib/origin.functions";
import { getStoredLang } from "@/lib/storage";

// "/" has no content of its own: every page lives under a language prefix (/pl, /no, /de, /en).
export const Route = createFileRoute("/")({
  beforeLoad: async () => {
    let lang;
    if (typeof window === "undefined") {
      lang = await getPreferredLang();
    } else {
      // In the browser no network is needed, so the redirect also works offline.
      const stored = getStoredLang();
      lang = isLang(stored) ? stored : pickLang(navigator.languages);
    }
    throw redirect({ to: "/$lang", params: { lang } });
  },
});
