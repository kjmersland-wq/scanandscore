import type { Lang } from "./i18n";

// Pro is sold as one one-time payment (no subscription) and unlocked with a Polar license key.
// The owner chose to show the price range in euro in every language edition.
// The public Polar checkout link for Pro. Its success address is set in Polar.
export const PRO_CHECKOUT_URL =
  "https://buy.polar.sh/polar_cl_F9fdvGGdv5Al5kLtuqxVnkXwVUDyGoL6l5HwF3a1nlq";

/** Polar copies reference_id into the order, so the welcome mail gets the buyer's language. */
export const proCheckoutUrl = (lang: Lang) => `${PRO_CHECKOUT_URL}?reference_id=${lang}`;

export const PRO_PRICE: Record<Lang, string> = {
  en: "€11",
  de: "€11",
  no: "€11",
  pl: "€11",
};
