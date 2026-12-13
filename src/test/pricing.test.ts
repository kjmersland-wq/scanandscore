import { describe, expect, it } from "vitest";
import { t } from "@/lib/i18n";
import { PRO_PRICE } from "@/lib/pricing";

describe("Pro price", () => {
  it("is shown in euro in every language", () => {
    expect(PRO_PRICE.en).toBe("€9–12");
    expect(PRO_PRICE.de).toBe("€9–12");
    expect(PRO_PRICE.no).toBe("€9–12");
    expect(PRO_PRICE.pl).toBe("€9–12");
  });

  it("is yearly only", () => {
    expect(t("en", "plan_price", { price: PRO_PRICE.en })).toBe("€9–12 per year");
    expect(t("no", "plan_price", { price: PRO_PRICE.no })).toBe("€9–12 per år");
    expect(t("pl", "plan_price", { price: PRO_PRICE.pl })).toBe("€9–12 rocznie");
    expect(t("de", "plan_price", { price: PRO_PRICE.de })).toBe("€9–12 pro Jahr");
  });
});
