import { BRAND_ORIGIN } from "./seo";

export const SHARE_NETWORKS = ["Facebook", "X", "WhatsApp", "LinkedIn"] as const;
export type ShareNetwork = (typeof SHARE_NETWORKS)[number];

/** The page as visitors should receive it: brand domain, no query (the personal goal stays private). */
export const sharePageUrl = (pathname: string) =>
  BRAND_ORIGIN + (pathname === "/" ? "/" : pathname.replace(/\/$/, ""));

export function shareLink(network: ShareNetwork, url: string, text: string) {
  const u = encodeURIComponent(url);
  const t = encodeURIComponent(text);
  switch (network) {
    case "Facebook":
      return `https://www.facebook.com/sharer/sharer.php?u=${u}`;
    case "X":
      return `https://x.com/intent/post?text=${t}&url=${u}`;
    case "WhatsApp":
      return `https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`;
    case "LinkedIn":
      return `https://www.linkedin.com/sharing/share-offsite/?url=${u}`;
  }
}
