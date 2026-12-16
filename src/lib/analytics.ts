// MMP Board visitor statistics. The site key and script address live only here and in
// .env.production (VITE_MMP_SITE_KEY / VITE_MMP_SCRIPT_URL), so the key can be swapped in one place.
const env = import.meta.env as Record<string, string | undefined>;

const DEFAULT_SCRIPT_URL = "https://www.mmpboard.com/t.js";

export function mmpScript(
  siteKey: string | undefined,
  scriptUrl: string | undefined,
  enabled: boolean,
) {
  const key = siteKey?.trim();
  if (!enabled || !key) return [];
  return [{ src: scriptUrl?.trim() || DEFAULT_SCRIPT_URL, defer: true, "data-site": key }];
}

/** Script tags for the root <head>; empty in dev or when no site key is set. */
export const analyticsScripts = mmpScript(
  env["VITE_MMP_SITE_KEY"],
  env["VITE_MMP_SCRIPT_URL"],
  Boolean(import.meta.env.PROD),
);

/** True when the statistics script is on the page; the footer then says so. */
export const HAS_ANALYTICS = analyticsScripts.length > 0;
