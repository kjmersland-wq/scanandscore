import { describe, expect, it } from "vitest";
import { t } from "@/lib/i18n";
import { PRO_PRICE } from "@/lib/pricing";

describe("Pro price", () => {
  it("is shown in euro in every language", () => {
    expect(PRO_PRICE.en).toBe("€11");
    expect(PRO_PRICE.de).toBe("€11");
    expect(PRO_PRICE.no).toBe("€11");
    expect(PRO_PRICE.pl).toBe("€11");
  });

  it("is a one-time payment", () => {
    expect(t("en", "plan_price", { price: PRO_PRICE.en })).toBe("€11 one-time");
    expect(t("no", "plan_price", { price: PRO_PRICE.no })).toBe("€11 én gang");
    expect(t("pl", "plan_price", { price: PRO_PRICE.pl })).toBe("€11 jednorazowo");
    expect(t("de", "plan_price", { price: PRO_PRICE.de })).toBe("€11 einmalig");
  });
});
