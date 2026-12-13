import type { Lang } from "./i18n";

// Pro is sold as one yearly subscription only; there is no monthly plan.
// The price range is shown in the currency each language edition is read in.
export const PRO_PRICE: Record<Lang, string> = {
  en: "€9–12",
  de: "€9–12",
  no: "99–129 kr",
  pl: "39–49 zł",
};
