// Preliminary in-app scoring engine. Deterministic: the same product always gets the same
// score. The Python backend (GET /api/scan/{ean}) replaces it and returns the same ScanResult.
import { lookupAdditive, resolveAdditiveCode, type Additive } from "./additives";
import { t, type Lang, type TKey } from "./i18n";

export const GOALS = ["clean", "satiety", "lowcarb"] as const;
export type Goal = (typeof GOALS)[number];
export const FREE_GOAL: Goal = "clean";

export function parseGoal(value: unknown): Goal {
  return GOALS.find((g) => g === value) ?? FREE_GOAL;
}

/** URL search for a product link: the free default goal stays out of the URL. */
export function goalSearch(goal: Goal): { goal?: string } {
  return goal === FREE_GOAL ? {} : { goal };
}

export type Grade = "great" | "ok" | "limit" | "avoid";
export type HiddenId = "sugar" | "palm" | "hydro" | "filler";

export interface Nutrients {
  kcal: number | null;
  sugar: number | null;
  carbs: number | null;
  salt: number | null;
  satFat: number | null;
  fiber: number | null;
  protein: number | null;
}

export interface Product {
  ean: string;
  name: string;
  brand: string;
  image: string | null;
  quantity: string;
  nova: 1 | 2 | 3 | 4 | null;
  categories: string[];
  nutrients: Nutrients;
  /** Raw additive tags or codes, any spelling. */
  additiveTags: string[];
  /** All known ingredient lists joined, any language. */
  ingredientsText: string;
  ingredientsCount: number | null;
  /** Open Food Facts ingredients analysis (en:vegan, en:non-vegetarian …). Missing for older data. */
  analysisTags?: string[];
  /** Set only for products a visitor added: they are not from Open Food Facts. */
  contributed?: { verifiedFamily: boolean; preliminary: boolean };
}

export interface Factor {
  id: string;
  points: number;
  label: string;
}

export interface ScanResult {
  product: Product;
  goal: Goal;
  lang: Lang;
  score: number;
  grade: Grade;
  factors: Factor[];
  additives: Additive[];
  hidden: { id: HiddenId; label: string }[];
  /** True when nutrition, ingredients or processing level is missing. */
  partial: boolean;
}

export function gradeFor(score: number): Grade {
  if (score >= 75) return "great";
  if (score >= 50) return "ok";
  if (score >= 25) return "limit";
  return "avoid";
}

const HIDDEN: Record<HiddenId, string[]> = {
  sugar: [
    "glucose-fructose", "glukose-fruktose", "glukozowo-fruktozow", "fructose-glucose", "fruktose-glukose",
    "fruktozowo-glukozow", "glucose syrup", "glukosesirup", "syrop glukozowy", "corn syrup", "maissirup",
    "maltodextrin", "maltodekstrin", "maltodekstryn", "dextrose", "dekstrose", "dekstroza", "invert sugar",
    "invertsukker", "cukier inwertowany", "invertzucker", "sirop de glucose",
  ],
  palm: ["palm oil", "palm fat", "palmeolje", "palmefett", "olej palmowy", "tłuszcz palmowy", "palmöl", "palmfett", "palme"],
  hydro: ["hydrogenated", "herdet", "utwardzon", "gehärtet", "hydrogén"],
  filler: [
    "modified starch", "modifisert stivelse", "skrobia modyfikowana", "modifizierte stärke",
    "mechanically separated", "mekanisk utbeinet", "oddzielone mechanicznie", "separatorenfleisch", "amidon modifié",
  ],
};
const SOURDOUGH = ["sourdough", "surdeig", "zakwas", "sauerteig"];
const YEAST = ["yeast", "gjær", "drożdż", "hefe"];
const FAST_CARBS = [
  ["maltodextrin", "maltodekstrin", "maltodekstryn"],
  ["syrup", "sirup", "syrop"],
  ["starch", "stivelse", "skrobia", "stärke"],
];
const STAPLES = ["en:breads", "en:fishes", "en:seafood", "en:dairies", "en:legumes-and-their-products"];

// Same data, different weighting per goal.
const WEIGHTS: Record<Goal, { sugar: number; nova: number; additives: number }> = {
  clean: { sugar: 1, nova: 1, additives: 1 },
  satiety: { sugar: 1.5, nova: 0.6, additives: 0.6 },
  lowcarb: { sugar: 1.5, nova: 0.6, additives: 0.6 },
};

const hasAny = (text: string, words: readonly string[]) => words.some((w) => text.includes(w));
const round1 = (n: number) => Math.round(n * 10) / 10;

export function scoreProduct(product: Product, goal: Goal, lang: Lang): ScanResult {
  const w = WEIGHTS[goal];
  const n = product.nutrients;
  const text = `${product.ingredientsText} ${product.name}`.toLowerCase();
  const isBeverage = product.categories.includes("en:beverages");
  const factors: Factor[] = [];
  const add = (key: TKey, points: number, vars?: Record<string, string | number>) => {
    const rounded = Math.round(points);
    if (rounded !== 0) factors.push({ id: key, points: rounded, label: t(lang, key, vars) });
  };

  // Additives: tags from the database plus any E numbers written in the ingredient list.
  const codes = new Set<string>();
  for (const raw of [...product.additiveTags, ...(text.match(/\be[\s-]?\d{3,4}[a-z]?\b/g) ?? [])]) {
    const code = resolveAdditiveCode(raw);
    if (code) codes.add(code);
  }
  const additives = [...codes].sort().map((code) => lookupAdditive(code, lang));
  const count = (risk: Additive["risk"]) => additives.filter((a) => a.risk === risk).length;
  const red = count("red");

  // A. Nutrition balance per 100 g/ml
  if (n.sugar !== null) {
    const v = { v: round1(n.sugar) };
    const [low, mid, high] = isBeverage ? [1, 5, 8] : [5, 12.5, 22.5];
    if (n.sugar <= low) add("f_sugar_low", 4, v);
    else if (n.sugar > high) add("f_sugar_high", (isBeverage ? -18 : -15) * w.sugar, v);
    else if (n.sugar > mid) add("f_sugar_mid", (isBeverage ? -10 : -8) * w.sugar, v);
  }
  if (n.salt !== null) {
    const v = { v: round1(n.salt) };
    if (n.salt <= 0.3) add("f_salt_low", 3, v);
    else if (n.salt > 1.8) add("f_salt_high", -10, v);
    else if (n.salt > 1.2) add("f_salt_mid", -5, v);
  }
  if (n.satFat !== null) {
    const v = { v: round1(n.satFat) };
    if (n.satFat <= 1.5) add("f_satfat_low", 3, v);
    else if (n.satFat > 10) add("f_satfat_high", -10, v);
    else if (n.satFat > 5) add("f_satfat_mid", -5, v);
  }
  if (n.fiber !== null && n.fiber >= 3) add("f_fiber", n.fiber >= 6 ? 8 : 5, { v: round1(n.fiber) });
  if (n.protein !== null && n.protein >= 6) {
    add("f_protein", n.protein >= 12 ? 6 : 3, { v: round1(n.protein) });
  }

  // Processing level, weighed against category: a fibre-rich bread is not a soda.
  const nutritiousStaple =
    product.categories.some((c) => STAPLES.includes(c)) &&
    ((n.fiber ?? 0) >= 5 || (n.protein ?? 0) >= 10) &&
    red === 0;
  if (product.nova === 1) add("f_nova1", 25 * w.nova);
  else if (product.nova === 2) add("f_nova2", 10 * w.nova);
  else if (product.nova === 3) add(nutritiousStaple ? "f_nova3_good" : "f_nova3", (nutritiousStaple ? 12 : 8) * w.nova);
  else if (product.nova === 4) add(nutritiousStaple ? "f_nova4_soft" : "f_nova4", (nutritiousStaple ? -6 : -20) * w.nova);

  // E numbers
  const ingredientsKnown = product.ingredientsText.trim() !== "" || product.ingredientsCount !== null;
  if (additives.length === 0) {
    if (ingredientsKnown) add("f_add_none", 8 * w.additives);
  } else {
    add("f_add_red", Math.max(-30, red * -10) * w.additives, { n: red });
    add("f_add_yellow", Math.max(-12, count("yellow") * -4) * w.additives, { n: count("yellow") });
    add("f_add_unknown", Math.max(-6, count("unknown") * -2) * w.additives, { n: count("unknown") });
  }

  // Purity radar
  const hidden: ScanResult["hidden"] = [];
  const sugarHits = HIDDEN.sugar.filter((word) => text.includes(word)).length;
  if (sugarHits > 0) {
    hidden.push({ id: "sugar", label: t(lang, "h_sugar") });
    add("f_hid_sugar", Math.max(-12, sugarHits * -6) * w.sugar);
  }
  if (hasAny(text, HIDDEN.palm)) {
    hidden.push({ id: "palm", label: t(lang, "h_palm") });
    add("f_hid_palm", -6);
  }
  if (hasAny(text, HIDDEN.hydro)) {
    hidden.push({ id: "hydro", label: t(lang, "h_hydro") });
    add("f_hid_hydro", -12);
  }
  if (hasAny(text, HIDDEN.filler)) {
    hidden.push({ id: "filler", label: t(lang, "h_filler") });
    add("f_hid_filler", -4);
  }

  // Bread & sourdough
  if (hasAny(text, SOURDOUGH)) {
    const cheats = additives.some((a) => a.role === "emulsifier" || a.role === "preservative");
    if (cheats) add("f_sourdough_fake", -12);
    else if (
      additives.length === 0 &&
      product.ingredientsCount !== null &&
      product.ingredientsCount <= 5 &&
      !hasAny(text, YEAST)
    ) {
      add("f_sourdough_real", 15);
    }
  }

  // B. Goal-specific factors
  if (goal === "satiety" && n.kcal !== null && n.kcal > 0) {
    const filling = (((n.protein ?? 0) + (n.fiber ?? 0)) / n.kcal) * 100;
    const v = { v: round1(filling) };
    if (filling >= 8) add("f_satiety_high", 20, v);
    else if (filling >= 5) add("f_satiety_mid", 12, v);
    else if (filling < 1.5) add("f_satiety_low", -8, v);
    const e = { v: Math.round(n.kcal) };
    if (n.kcal > 400) add("f_energy_high", -15, e);
    else if (n.kcal > 250) add("f_energy_mid", -8, e);
    else if (n.kcal < 100 && !(isBeverage && (n.sugar ?? 0) > 2.5)) add("f_energy_low", 6, e);
  }
  if (goal === "lowcarb") {
    if (n.carbs !== null) {
      const v = { v: round1(n.carbs) };
      if (n.carbs <= 5) add("f_carbs_vlow", 20, v);
      else if (n.carbs <= 10) add("f_carbs_low", 10, v);
      else if (n.carbs > 40) add("f_carbs_high", -22, v);
      else if (n.carbs > 20) add("f_carbs_mid", -12, v);
      if (n.carbs <= 10 && (n.protein ?? 0) >= 15) add("f_lc_protein", 6);
    }
    const fast = FAST_CARBS.filter((group) => hasAny(text, group)).length;
    if (fast > 0) add("f_fastcarbs", fast * -5);
  }

  const total = 50 + factors.reduce((sum, f) => sum + f.points, 0);
  const score = Math.min(100, Math.max(0, total));
  const nutritionMissing = n.sugar === null || n.salt === null || n.satFat === null;

  return {
    product,
    goal,
    lang,
    score,
    grade: gradeFor(score),
    factors: factors.sort((a, b) => b.points - a.points),
    additives,
    hidden,
    partial: nutritionMissing || !ingredientsKnown || product.nova === null,
  };
}
