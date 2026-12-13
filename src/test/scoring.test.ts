import { describe, expect, it } from "vitest";
import { lookupAdditive, resolveAdditiveCode } from "@/lib/additives";
import { normalizeEan } from "@/lib/ean";
import { scoreProduct, type Product } from "@/lib/scoring";

const base: Product = {
  ean: "5901234123457",
  name: "Test",
  brand: "",
  image: null,
  quantity: "",
  nova: 3,
  categories: ["en:breads"],
  nutrients: { kcal: 240, sugar: 2, carbs: 45, salt: 1.1, satFat: 0.4, fiber: 7, protein: 8 },
  additiveTags: [],
  ingredientsText: "",
  ingredientsCount: null,
};
const ids = (p: Product, goal: "clean" | "satiety" | "lowcarb" = "clean") =>
  scoreProduct(p, goal, "en").factors.map((f) => f.id);

describe("barcode check digit", () => {
  it("accepts valid EAN-13 and EAN-8", () => {
    expect(normalizeEan("5901234123457")).toBe("5901234123457");
    expect(normalizeEan("96385074")).toBe("96385074");
  });
  it("rejects a wrong check digit and other lengths", () => {
    expect(normalizeEan("5901234123458")).toBeNull();
    expect(normalizeEan("96385075")).toBeNull();
    expect(normalizeEan("12345")).toBeNull();
  });
});

describe("E-number table", () => {
  it("classifies E300 green, E450 yellow and E250/E951/E102 red", () => {
    expect(lookupAdditive("e300", "en").risk).toBe("green");
    expect(lookupAdditive("e450", "en").risk).toBe("yellow");
    for (const code of ["e250", "e951", "e102"]) expect(lookupAdditive(code, "en").risk).toBe("red");
  });
  it("resolves database tags and label spellings", () => {
    expect(resolveAdditiveCode("en:e322i")).toBe("e322");
    expect(resolveAdditiveCode("E 472e")).toBe("e472e");
  });
});

describe("sourdough rules", () => {
  const sourdough: Product = {
    ...base,
    ingredientsText: "mąka żytnia, woda, zakwas żytni, sól",
    ingredientsCount: 4,
  };
  it("rewards real sourdough with at most 5 ingredients, no yeast and no E numbers", () => {
    expect(ids(sourdough)).toContain("f_sourdough_real");
  });
  it("gives no reward with industrial yeast or more than 5 ingredients", () => {
    expect(ids({ ...sourdough, ingredientsText: `${sourdough.ingredientsText}, drożdże` })).not.toContain(
      "f_sourdough_real",
    );
    expect(ids({ ...sourdough, ingredientsCount: 6 })).not.toContain("f_sourdough_real");
  });
  it("exposes sourdough sold with emulsifiers (E471/E472e) or preservatives", () => {
    for (const cheat of ["E471", "E472e", "E282"]) {
      const result = ids({ ...sourdough, ingredientsText: `${sourdough.ingredientsText}, ${cheat}` });
      expect(result).toContain("f_sourdough_fake");
      expect(result).not.toContain("f_sourdough_real");
    }
  });
});

describe("processing weighed against category", () => {
  it("does not punish fibre-rich bread like soda", () => {
    const bread = scoreProduct({ ...base, nova: 4 }, "clean", "en");
    const soda = scoreProduct(
      {
        ...base,
        nova: 4,
        categories: ["en:beverages"],
        nutrients: { kcal: 42, sugar: 10.6, carbs: 10.6, salt: 0, satFat: 0, fiber: 0, protein: 0 },
      },
      "clean",
      "en",
    );
    expect(bread.factors.map((f) => f.id)).toContain("f_nova4_soft");
    expect(soda.factors.map((f) => f.id)).toContain("f_nova4");
    expect(bread.score).toBeGreaterThan(soda.score);
  });
});

describe("purity radar", () => {
  it("finds hidden sugar, palm oil and hydrogenated fat", () => {
    const result = scoreProduct(
      { ...base, ingredientsText: "syrop glukozowo-fruktozowy, maltodekstrin, olej palmowy, herdet fett" },
      "clean",
      "en",
    );
    expect(result.hidden.map((h) => h.id)).toEqual(["sugar", "palm", "hydro"]);
  });
});

describe("goal modes", () => {
  it("scores stay within 0–100", () => {
    for (const goal of ["clean", "satiety", "lowcarb"] as const) {
      const { score } = scoreProduct(base, goal, "en");
      expect(score).toBeGreaterThanOrEqual(0);
      expect(score).toBeLessThanOrEqual(100);
    }
  });
  it("low carb flags the same bread that clean food accepts", () => {
    expect(ids(base, "lowcarb")).toContain("f_carbs_high");
    expect(scoreProduct(base, "lowcarb", "en").score).toBeLessThan(scoreProduct(base, "clean", "en").score);
  });
  it("satiety rewards protein and fibre per 100 kcal", () => {
    const skyr: Product = {
      ...base,
      categories: ["en:dairies"],
      nutrients: { kcal: 60, sugar: 4, carbs: 4, salt: 0.1, satFat: 0.1, fiber: 0, protein: 11 },
    };
    expect(ids(skyr, "satiety")).toContain("f_satiety_high");
  });
});
