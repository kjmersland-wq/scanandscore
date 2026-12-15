import { describe, expect, it } from "vitest";
import { checkFilters, FILTER_IDS } from "@/lib/filters";
import { previewProduct } from "@/lib/contributed-product";

const product = (ingredients: string) =>
  previewProduct("0", { name: "x", brand: "", ingredients, nutrients: {} });
const hits = (ingredients: string) => checkFilters(product(ingredients), FILTER_IDS).hits;

describe("personal filters", () => {
  it("finds the allergens in every language the app supports", () => {
    expect(hits("Wheat flour, skimmed milk powder, egg, soy lecithin")).toEqual(
      expect.arrayContaining(["gluten", "milk", "egg", "soy"]),
    );
    expect(hits("Hvetemel, lettmelk, egg, jordnøtter, sesamfrø")).toEqual(
      expect.arrayContaining(["gluten", "milk", "egg", "peanut", "sesame"]),
    );
    expect(hits("mąka pszenna, mleko, jaja, orzechy laskowe, olej palmowy")).toEqual(
      expect.arrayContaining(["gluten", "milk", "egg", "nuts", "palm"]),
    );
    expect(
      hits("Weizenmehl, Vollmilchpulver, Eigelb, Haselnüsse, Süßstoff, Senf, Sellerie"),
    ).toEqual(
      expect.arrayContaining(["gluten", "milk", "egg", "nuts", "sweeteners", "mustard", "celery"]),
    );
  });
  it("finds sweeteners written as E numbers", () => {
    expect(hits("Water, sweeteners (E951, E950)")).toContain("sweeteners");
    expect(hits("Water, E1520")).not.toContain("sweeteners");
  });
  it("does not trip on look-alike words", () => {
    expect(hits("Sugar, cocoa butter, maltodextrin, rice, nutmeg")).toEqual([]);
    expect(hits("Kakaosmør, sukker, ris")).toEqual([]);
  });
  it("does not call plant drinks milk", () => {
    expect(hits("Water, oat drink, havremelk, kokosmelk, soya")).not.toContain("milk");
    expect(hits("Vollmilchpulver, lettmelk")).toContain("milk");
  });
  it("only reports what the visitor chose", () => {
    expect(checkFilters(product("milk, egg"), ["egg"]).hits).toEqual(["egg"]);
  });
  it("says so when there is no ingredient list to check", () => {
    const none = checkFilters(product(""), FILTER_IDS);
    expect(none.checked).toBe(false);
    expect(none.hits).toEqual([]);
    expect(none.unchecked).toHaveLength(FILTER_IDS.length);
  });
});
