import type { Lang } from "./i18n";

// Pro is sold as one yearly subscription only; there is no monthly plan.
// The owner chose to show the price range in euro in every language edition.
export const PRO_PRICE: Record<Lang, string> = {
  en: "€9–12",
  de: "€9–12",
  no: "€9–12",
  pl: "€9–12",
};
