// Differential test, step 1: random Open Food Facts records scored by the TypeScript engine.
// Run: bun worker/tools/parity_cases.ts [count] [seed] | python3 worker/tools/parity_check.py
import { resolveAdditiveCode } from "../../src/lib/additives";
import { normalizeEan } from "../../src/lib/ean";
import { LANGS } from "../../src/lib/i18n";
import { toProduct } from "../../src/lib/off";
import { GOALS, scoreProduct } from "../../src/lib/scoring";

const count = Number(process.argv[2] ?? 20000);
let seed = Number(process.argv[3] ?? 1);
const random = () => {
  seed = (seed * 48271) % 2147483647;
  return seed / 2147483647;
};
const pick = <T>(list: readonly T[]): T => list[Math.floor(random() * list.length)]!;
const some = <T>(list: readonly T[], max: number) =>
  Array.from({ length: Math.floor(random() * (max + 1)) }, () => pick(list));

const WORDS = [
  "glucose-fructose",
  "Glukosesirup",
  "syrop glukozowy",
  "MALTODEXTRIN",
  "dekstrose",
  "invertsukker",
  "palm oil",
  "palmeolje",
  "PALMÖL",
  "olej palmowy",
  "tłuszcz palmowy",
  "uherdet",
  "herdet fett",
  "non-hydrogenated",
  "gehärtet",
  "utwardzony",
  "modifisert stivelse",
  "separatorenfleisch",
  "sourdough",
  "SURDEIG",
  "zakwas",
  "Sauerteig",
  "gjær",
  "yeast",
  "drożdże",
  "Hefe",
  "starch",
  "skrobia",
  "Stärke",
  "sirup",
  "E471",
  "e 472e",
  "E-250",
  "e 330",
  "øe951",
  "ée102",
  "e150d",
  "E322i",
  "e1422",
  "e14220",
  "e999",
  "vitamin e 300mg",
  "E١٢٣",
  "İ",
  "ΣΟΦΟΣ",
  "water",
  "salt",
  "mel",
  "😀",
  ",",
  "(",
  ")",
];
const TAGS = [
  "en:e322",
  "en:e322i",
  "en:e150d",
  "en:e471",
  "en:e999",
  "en:e160aii",
  "E 951",
  "e-250",
  "en:e500ii",
  "en:e14xx",
  "xx",
  "",
  "fr:e202",
  "en:e1442",
  "en:e101i",
  "e 129",
];
const CATEGORIES = [
  "en:beverages",
  "en:breads",
  "en:fishes",
  "en:seafood",
  "en:dairies",
  "en:snacks",
  "en:legumes-and-their-products",
];
// Thresholds, halves and awkward spellings of numbers.
const EDGES = [
  0, 0.04, 0.05, 0.3, 0.35, 1, 1.2, 1.25, 1.5, 1.8, 2.5, 3, 5, 6, 8, 10, 12, 12.5, 15, 20, 22.5, 25,
  40, 100, 250, 250.5, 399.5, 400, 400.5, -1, -0.5, 1e-7, 1e21, 1e308,
];
const ODD = [
  "",
  " ",
  "  7.5 ",
  "1_000",
  "nan",
  "Infinity",
  "0x1A",
  ".5",
  "5.",
  "1e2",
  "12,5",
  "abc",
  null,
  true,
  [],
  {},
];

const value = () => {
  const r = random();
  if (r < 0.15) return undefined;
  if (r < 0.45) return pick(EDGES);
  if (r < 0.55) return pick(ODD);
  if (r < 0.65) return String(pick(EDGES));
  if (r < 0.85) return Math.round(random() * 600) / pick([1, 10, 100]);
  return random() * pick([1, 10, 100, 900]);
};
const text = () => (random() < 0.4 ? undefined : some(WORDS, 6).join(pick([" ", ", ", "\n"])));
const label = () => pick([undefined, "", "  ", " Grovbrød ", "﻿Surdeig ", "Cola e950", 12, null]);

for (let i = 0; i < count; i++) {
  const raw: Record<string, unknown> = {
    product_name: label(),
    generic_name: label(),
    brands: pick([undefined, "", "Tine, Q", " , x", "Mills"]),
    quantity: label(),
    nova_group: pick([undefined, 1, 2, 3, 4, "1", "4", 5, 0, 2.5, "", null]),
    additives_tags: random() < 0.3 ? undefined : some(TAGS, 8),
    categories_tags: random() < 0.3 ? undefined : some(CATEGORIES, 3),
    ingredients_n: pick([undefined, 0, 1, 4, 5, 6, 30, "4", "", 4.5]),
    image_front_small_url: pick([undefined, "", "https://x/s.jpg"]),
    image_front_url: pick([undefined, "https://x/l.jpg"]),
    nutriments: {
      "energy-kcal_100g": value(),
      sugars_100g: value(),
      carbohydrates_100g: value(),
      salt_100g: value(),
      "saturated-fat_100g": value(),
      fiber_100g: value(),
      proteins_100g: value(),
    },
    ingredients_text: text(),
    ingredients_text_pl: text(),
    ingredients_text_nb: text(),
    ingredients_text_en: text(),
  };
  const goal = pick(GOALS);
  const lang = pick(LANGS);
  const wire = JSON.parse(JSON.stringify(raw)) as Record<string, unknown>;
  const out = JSON.stringify(scoreProduct(toProduct("5901234123457", wire), goal, lang));

  const code = pick([...TAGS, ...WORDS]);
  const barcode = pick([
    "5901234123457",
    "96385074",
    "036000291452",
    "5901 2341-23457",
    "123",
    "",
    "５９",
    "96385074 ",
  ]);
  console.log(
    JSON.stringify({
      raw: wire,
      goal,
      lang,
      out,
      code,
      resolved: resolveAdditiveCode(code),
      barcode,
      ean: normalizeEan(barcode),
    }),
  );
}
