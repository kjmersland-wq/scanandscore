// Personal filters: what the visitor wants to avoid, checked against the ingredient text.
// The patterns cover English, Norwegian, Polish and German, because a product's ingredients are
// in the language of the country it was sold in. A word must start at a word boundary, so
// "kakaosmør" does not match "smør". This helps; it is not an allergy guarantee.
import type { TKey } from "./i18n";
import type { Product } from "./scoring";

export const FILTER_IDS = [
  "gluten",
  "milk",
  "egg",
  "peanut",
  "nuts",
  "soy",
  "fish",
  "shellfish",
  "sesame",
  "celery",
  "mustard",
  "palm",
  "sweeteners",
  "seedoils",
  "ultra",
  "vegan",
  "vegetarian",
] as const;
export type FilterId = (typeof FILTER_IDS)[number];

const start = String.raw`(?<!\p{L})`;
const anywhere = (words: string) => String.raw`(?:${words})`;
// Compound words ("lettmelk", "Vollmilchpulver") need a match inside the word, but not plant "milks".
const PLANT = [
  "kokos",
  "mandel",
  "havre",
  "soya",
  "soja",
  "ris",
  "oat ",
  "coconut ",
  "almond ",
  "soy ",
  "rice ",
  "mandl",
]
  .map((p) => `(?<!${p})`)
  .join("");
const whole = (words: string) => String.raw`${start}(?:${words})(?!\p{L})`;
const prefix = (words: string) => String.raw`${start}(?:${words})`;

/** Filters worked out from other data than the ingredient text. */
const SPECIAL = ["ultra", "vegan", "vegetarian"] as const;
type SpecialId = (typeof SPECIAL)[number];
type TextId = Exclude<FilterId, SpecialId>;
const isSpecial = (id: FilterId): id is SpecialId => (SPECIAL as readonly string[]).includes(id);

const PATTERNS: Record<TextId, string> = {
  gluten: [
    prefix(
      "wheat|bygg|barley|jęczmie|havre|oats?|hafer|owies|spelt|orkisz|dinkel|semolina|kamut|durum|seitan|słód|malz|malt(?!odextrin|itol)",
    ),
    anywhere("hvete|weizen|pszen|gluten|gerste|roggen"),
    whole("rug|rye|roggen|żyt\\p{L}*|rugmel|oat"),
  ].join("|"),
  milk: [
    `${PLANT}${anywhere("milk|melk|mjølk|mælk|milch")}`,
    prefix(
      "mleko|mleka|mleczn|lakto|lacto|whey|myse|serwatk|molke|kasein|casein|kazein|smør|fløte|cream|śmietan|sahne|jogurt|yogurt|yoghurt|cheese|käse|kvark|quark|masł|(?<!cocoa )(?<!peanut )(?<!shea )butter",
    ),
    whole("ost|ser|rømme|skyr"),
  ].join("|"),
  egg: [
    prefix("egg|jaj|eier|eigelb|eiklar|eiweiss|eiweiß|vollei|albumin|ovalbumin"),
    whole("ei|eggs?"),
  ].join("|"),
  peanut: prefix("peanut|jordnøtt|jordnot|arachid|orzeszk\\p{L}* ziemn|erdn[uü]|groundnut"),
  nuts: [
    prefix(
      "almond|mandel|mandl|migdał|hazeln|hassel|hasel|walnut|valnøtt|waln[uü]|cashew|kasjunøtt|kaju|nerkowc|pistach|pistasj|pecan|pekan|macadamia|paranøtt|brazil nut|orzech|nøtt|n[uü]ss|n[uü]sse",
    ),
    whole("nuts?|nut"),
  ].join("|"),
  soy: prefix("soy|soj|soia"),
  fish: prefix(
    "fish|fisk|fisch|ryb|torsk|cod\\b|salmon|laks|łosoś|lachs|tuna|tunfisk|tuńczyk|thunfisch|ansjos|anchov|sardin|makrel|mackerel|sild|herring|śledź|hering|surimi",
  ),
  shellfish: prefix(
    "shrimp|reker|rekene|krabb|crab|krewetk|krab|garnele|hummer|lobster|homar|krebs|skalldyr|crustacean|skorupiak|mussel|blåskjell|skjell|małż|muschel|weichtier|mollus|bløtdyr|østers|oyster|ostryg|squid|blekksprut|kalmar|tintenfisch|mięczak",
  ),
  sesame: prefix("sesam|sezam|sesame"),
  celery: prefix("selleri|celery|seler|sellerie"),
  mustard: prefix("sennep|mustard|musztard|senf"),
  palm: prefix("palm(?!it)"),
  seedoils: anywhere(
    "rapeseed oil|canola oil|sunflower oil|soybean oil|soya oil|corn oil|rapsolje|solsikkeolje|soyaolje|sojaolje|maisolje|olej rzepakowy|olej słonecznikowy|olej sojowy|olej kukurydziany|rapsöl|sonnenblumenöl|sojaöl|maisöl|maiskeimöl",
  ),
  sweeteners: [
    prefix(
      "aspartam|sukralos|sucralos|acesulfam|stevi|sakkarin|saccharin|cyklamat|cyclamat|søtstoff|sweetener|słodzik|süßstoff|sussstoff|xylitol|sorbitol|erytryt|erythrit",
    ),
    String.raw`(?<![A-Za-z0-9])e\s?9(?:5\d|6\d)(?!\d)`,
  ].join("|"),
};

const REGEX = Object.fromEntries(
  FILTER_IDS.filter((id): id is TextId => !isSpecial(id)).map((id) => [
    id,
    new RegExp(PATTERNS[id], "iu"),
  ]),
) as Record<TextId, RegExp>;

export const FILTER_LABEL: Record<FilterId, TKey> = {
  gluten: "filter_gluten",
  milk: "filter_milk",
  egg: "filter_egg",
  peanut: "filter_peanut",
  nuts: "filter_nuts",
  soy: "filter_soy",
  fish: "filter_fish",
  shellfish: "filter_shellfish",
  sesame: "filter_sesame",
  celery: "filter_celery",
  mustard: "filter_mustard",
  palm: "filter_palm",
  sweeteners: "filter_sweeteners",
  seedoils: "filter_seedoils",
  ultra: "filter_ultra",
  vegan: "filter_vegan",
  vegetarian: "filter_vegetarian",
};

/** What a hit is called in the warning: "not vegan" reads better than "Vegan only". */
export const FILTER_HIT_LABEL: Record<FilterId, TKey> = {
  ...FILTER_LABEL,
  vegan: "filter_hit_vegan",
  vegetarian: "filter_hit_vegetarian",
};

export const isFilterId = (value: string): value is FilterId =>
  (FILTER_IDS as readonly string[]).includes(value);

export interface FilterCheck {
  /** False when the product has no ingredient list, so nothing could be checked. */
  checked: boolean;
  hits: FilterId[];
  /** Active filters the data could not answer (no NOVA group, no vegan analysis). */
  unchecked: FilterId[];
}

/** Open Food Facts' analysis of one diet: true = it breaks the diet, null = unknown. */
function breaksDiet(tags: readonly string[] | undefined, diet: "vegan" | "vegetarian") {
  if (!tags || tags.length === 0) return null;
  if (tags.includes(`en:non-${diet}`) || tags.includes(`en:maybe-${diet}`)) return true;
  if (tags.includes(`en:${diet}`)) return false;
  return null;
}

export function checkFilters(product: Product, active: readonly string[]): FilterCheck {
  const ids = FILTER_IDS.filter((id) => active.includes(id));
  const text = [product.ingredientsText, ...product.additiveTags].join(" ").trim();
  const hasIngredients =
    product.ingredientsText.trim().length > 0 || product.additiveTags.length > 0;
  const hits: FilterId[] = [];
  const unchecked: FilterId[] = [];
  for (const id of ids) {
    if (id === "ultra") {
      if (product.nova === null) unchecked.push(id);
      else if (product.nova === 4) hits.push(id);
    } else if (id === "vegan" || id === "vegetarian") {
      const broken = breaksDiet(product.analysisTags, id);
      if (broken === null) unchecked.push(id);
      else if (broken) hits.push(id);
    } else if (!hasIngredients) {
      unchecked.push(id);
    } else if (REGEX[id].test(text)) {
      hits.push(id);
    }
  }
  // Nothing at all could be answered: the product has no data for these filters.
  return { checked: ids.length > 0 && unchecked.length < ids.length, hits, unchecked };
}
