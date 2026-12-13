import { describe, expect, it } from "vitest";
import { languagePath } from "@/lib/paths";

describe("Language addresses", () => {
  it("keeps English on the root domain without a language prefix", () => {
    expect(languagePath("en")).toBe("/");
    expect(languagePath("en", "/compare")).toBe("/compare");
    expect(languagePath("en", "/product/7622210449283")).toBe("/product/7622210449283");
  });

  it.each(["no", "de", "pl"] as const)("keeps the /%s language prefix", (lang) => {
    expect(languagePath(lang)).toBe(`/${lang}`);
    expect(languagePath(lang, "/compare")).toBe(`/${lang}/compare`);
  });
});