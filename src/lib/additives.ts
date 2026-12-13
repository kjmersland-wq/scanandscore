import type { Lang } from "./i18n";

export type Risk = "green" | "yellow" | "red" | "unknown";
export type Role =
  | "colour"
  | "preservative"
  | "antioxidant"
  | "emulsifier"
  | "thickener"
  | "acid"
  | "sweetener"
  | "enhancer"
  | "raising"
  | "other";

// [risk, role, English, Polish, Norwegian, German]
type Row = readonly [Risk, Role, string, string, string, string];

// Bundled with the app so the whole table is available offline.
const TABLE: Record<string, Row> = {
  e100: ["green", "colour", "Curcumin", "Kurkumina", "Kurkumin", "Kurkumin"],
  e101: ["green", "colour", "Riboflavin", "Ryboflawina", "Riboflavin", "Riboflavin"],
  e102: ["red", "colour", "Tartrazine", "Tartrazyna", "Tartrazin", "Tartrazin"],
  e104: ["red", "colour", "Quinoline yellow", "Żółcień chinolinowa", "Kinolingult", "Chinolingelb"],
  e110: ["red", "colour", "Sunset yellow", "Żółcień pomarańczowa", "Paraoransje", "Gelborange S"],
  e120: ["yellow", "colour", "Carmine", "Koszenila", "Karmin", "Karmin"],
  e122: ["red", "colour", "Azorubine", "Azorubina", "Azorubin", "Azorubin"],
  e124: ["red", "colour", "Ponceau 4R", "Czerwień koszenilowa", "Nykockin", "Cochenillerot A"],
  e129: ["red", "colour", "Allura red", "Czerwień Allura", "Allurarød", "Allurarot"],
  e133: ["yellow", "colour", "Brilliant blue", "Błękit brylantowy", "Briljantblå", "Brillantblau"],
  e150a: ["green", "colour", "Plain caramel", "Karmel prosty", "Karamell", "Zuckerkulör"],
  e150c: ["yellow", "colour", "Ammonia caramel", "Karmel amoniakalny", "Ammoniakkaramell", "Ammoniak-Zuckerkulör"],
  e150d: ["yellow", "colour", "Sulphite ammonia caramel", "Karmel amoniakalno-siarczynowy", "Ammoniert sulfittkaramell", "Ammonsulfit-Zuckerkulör"],
  e160a: ["green", "colour", "Carotenes", "Karoteny", "Karotener", "Carotine"],
  e160c: ["green", "colour", "Paprika extract", "Ekstrakt z papryki", "Paprikaekstrakt", "Paprikaextrakt"],
  e162: ["green", "colour", "Beetroot red", "Czerwień buraczana", "Rødbetfarge", "Betenrot"],
  e171: ["red", "colour", "Titanium dioxide", "Dwutlenek tytanu", "Titandioksid", "Titandioxid"],
  e200: ["yellow", "preservative", "Sorbic acid", "Kwas sorbowy", "Sorbinsyre", "Sorbinsäure"],
  e202: ["yellow", "preservative", "Potassium sorbate", "Sorbinian potasu", "Kaliumsorbat", "Kaliumsorbat"],
  e211: ["yellow", "preservative", "Sodium benzoate", "Benzoesan sodu", "Natriumbenzoat", "Natriumbenzoat"],
  e220: ["yellow", "preservative", "Sulphur dioxide", "Dwutlenek siarki", "Svoveldioksid", "Schwefeldioxid"],
  e223: ["yellow", "preservative", "Sodium metabisulphite", "Pirosiarczyn sodu", "Natriumdisulfitt", "Natriummetabisulfit"],
  e249: ["red", "preservative", "Potassium nitrite", "Azotyn potasu", "Kaliumnitritt", "Kaliumnitrit"],
  e250: ["red", "preservative", "Sodium nitrite", "Azotyn sodu", "Natriumnitritt", "Natriumnitrit"],
  e251: ["red", "preservative", "Sodium nitrate", "Azotan sodu", "Natriumnitrat", "Natriumnitrat"],
  e252: ["red", "preservative", "Potassium nitrate", "Azotan potasu", "Kaliumnitrat", "Kaliumnitrat"],
  e270: ["green", "acid", "Lactic acid", "Kwas mlekowy", "Melkesyre", "Milchsäure"],
  e282: ["yellow", "preservative", "Calcium propionate", "Propionian wapnia", "Kalsiumpropionat", "Calciumpropionat"],
  e296: ["green", "acid", "Malic acid", "Kwas jabłkowy", "Eplesyre", "Äpfelsäure"],
  e300: ["green", "antioxidant", "Ascorbic acid (vitamin C)", "Kwas askorbinowy (witamina C)", "Askorbinsyre (vitamin C)", "Ascorbinsäure (Vitamin C)"],
  e301: ["green", "antioxidant", "Sodium ascorbate", "Askorbinian sodu", "Natriumaskorbat", "Natriumascorbat"],
  e306: ["green", "antioxidant", "Tocopherols (vitamin E)", "Tokoferole (witamina E)", "Tokoferoler (vitamin E)", "Tocopherole (Vitamin E)"],
  e316: ["yellow", "antioxidant", "Sodium erythorbate", "Izoaskorbinian sodu", "Natriumerytorbat", "Natriumerythorbat"],
  e320: ["red", "antioxidant", "BHA", "BHA", "BHA", "BHA"],
  e321: ["red", "antioxidant", "BHT", "BHT", "BHT", "BHT"],
  e322: ["green", "emulsifier", "Lecithins", "Lecytyny", "Lecitiner", "Lecithine"],
  e330: ["green", "acid", "Citric acid", "Kwas cytrynowy", "Sitronsyre", "Citronensäure"],
  e331: ["green", "acid", "Sodium citrates", "Cytryniany sodu", "Natriumsitrater", "Natriumcitrate"],
  e338: ["yellow", "acid", "Phosphoric acid", "Kwas fosforowy", "Fosforsyre", "Phosphorsäure"],
  e401: ["green", "thickener", "Sodium alginate", "Alginian sodu", "Natriumalginat", "Natriumalginat"],
  e406: ["green", "thickener", "Agar", "Agar", "Agar", "Agar"],
  e407: ["yellow", "thickener", "Carrageenan", "Karagen", "Karragenan", "Carrageen"],
  e410: ["green", "thickener", "Locust bean gum", "Mączka chleba świętojańskiego", "Johannesbrødkjernemel", "Johannisbrotkernmehl"],
  e412: ["green", "thickener", "Guar gum", "Guma guar", "Guarkjernemel", "Guarkernmehl"],
  e414: ["green", "thickener", "Gum arabic", "Guma arabska", "Gummi arabicum", "Gummi arabicum"],
  e415: ["green", "thickener", "Xanthan gum", "Guma ksantanowa", "Xantangummi", "Xanthan"],
  e420: ["yellow", "sweetener", "Sorbitol", "Sorbitol", "Sorbitol", "Sorbit"],
  e422: ["green", "other", "Glycerol", "Glicerol", "Glyserol", "Glycerin"],
  e440: ["green", "thickener", "Pectins", "Pektyny", "Pektiner", "Pektine"],
  e450: ["yellow", "raising", "Diphosphates", "Difosforany", "Difosfater", "Diphosphate"],
  e451: ["yellow", "other", "Triphosphates", "Trifosforany", "Trifosfater", "Triphosphate"],
  e452: ["yellow", "other", "Polyphosphates", "Polifosforany", "Polyfosfater", "Polyphosphate"],
  e460: ["green", "thickener", "Cellulose", "Celuloza", "Cellulose", "Cellulose"],
  e466: ["yellow", "thickener", "Cellulose gum (CMC)", "Guma celulozowa (CMC)", "Cellulosegummi (CMC)", "Carboxymethylcellulose (CMC)"],
  e471: ["yellow", "emulsifier", "Mono- and diglycerides of fatty acids", "Mono- i diglicerydy kwasów tłuszczowych", "Mono- og diglyserider av fettsyrer", "Mono- und Diglyceride von Speisefettsäuren"],
  e472e: ["yellow", "emulsifier", "DATEM", "DATEM", "DATEM", "DATEM"],
  e476: ["yellow", "emulsifier", "PGPR", "PGPR", "PGPR", "PGPR"],
  e481: ["yellow", "emulsifier", "Sodium stearoyl lactylate", "Stearoilomleczan sodu", "Natriumstearoyllaktylat", "Natriumstearoyllactylat"],
  e500: ["green", "raising", "Sodium carbonates", "Węglany sodu", "Natriumkarbonater", "Natriumcarbonate"],
  e503: ["green", "raising", "Ammonium carbonates", "Węglany amonu", "Ammoniumkarbonater", "Ammoniumcarbonate"],
  e621: ["yellow", "enhancer", "Monosodium glutamate", "Glutaminian sodu", "Mononatriumglutamat", "Mononatriumglutamat"],
  e627: ["yellow", "enhancer", "Disodium guanylate", "Guanylan disodowy", "Dinatriumguanylat", "Dinatriumguanylat"],
  e631: ["yellow", "enhancer", "Disodium inosinate", "Inozynian disodowy", "Dinatriuminosinat", "Dinatriuminosinat"],
  e950: ["red", "sweetener", "Acesulfame K", "Acesulfam K", "Acesulfam K", "Acesulfam K"],
  e951: ["red", "sweetener", "Aspartame", "Aspartam", "Aspartam", "Aspartam"],
  e952: ["red", "sweetener", "Cyclamate", "Cyklaminian", "Cyklamat", "Cyclamat"],
  e954: ["yellow", "sweetener", "Saccharin", "Sacharyna", "Sakkarin", "Saccharin"],
  e955: ["yellow", "sweetener", "Sucralose", "Sukraloza", "Sukralose", "Sucralose"],
  e960: ["yellow", "sweetener", "Steviol glycosides", "Glikozydy stewiolowe", "Steviolglykosider", "Steviolglycoside"],
  e965: ["yellow", "sweetener", "Maltitol", "Maltitol", "Maltitol", "Maltit"],
  e967: ["yellow", "sweetener", "Xylitol", "Ksylitol", "Xylitol", "Xylit"],
  e968: ["green", "sweetener", "Erythritol", "Erytrytol", "Erytritol", "Erythrit"],
  e1422: ["yellow", "thickener", "Acetylated distarch adipate", "Acetylowany adypinian diskrobiowy", "Acetylert distivelseadipat", "Acetyliertes Distärkeadipat"],
  e1442: ["yellow", "thickener", "Hydroxypropyl distarch phosphate", "Hydroksypropylofosforan diskrobiowy", "Hydroksypropyldistivelsefosfat", "Hydroxypropyldistärkephosphat"],
};

const NAME_INDEX: Record<Lang, 2 | 3 | 4 | 5> = { en: 2, pl: 3, no: 4, de: 5 };

export interface Additive {
  /** Lowercase code, e.g. "e472e". */
  code: string;
  risk: Risk;
  role: Role;
  /** Localized name, or null when the code is not in the table. */
  name: string | null;
}

/** Resolves any spelling ("E 322", "en:e322i", "e-472e") to the table's code. */
export function resolveAdditiveCode(raw: string): string | null {
  const match = /e[\s-]?(\d{3,4})([a-z]*)/i.exec(raw.replace(/^[a-z]{2}:/i, ""));
  if (!match) return null;
  const base = `e${match[1] ?? ""}`;
  const suffix = (match[2] ?? "").toLowerCase();
  if (suffix && TABLE[base + suffix]) return base + suffix;
  const letter = suffix.replace(/[ivx]+$/, "");
  if (letter && TABLE[base + letter]) return base + letter;
  if (TABLE[base]) return base;
  // Not in the table: keep a letter variant (e150d) but drop roman sub-numbers (e322i).
  return letter.length === 1 ? base + letter : base;
}

export function lookupAdditive(code: string, lang: Lang): Additive {
  const row = TABLE[code];
  if (!row) return { code, risk: "unknown", role: "other", name: null };
  return { code, risk: row[0], role: row[1], name: row[NAME_INDEX[lang]] };
}

export function formatAdditiveCode(code: string): string {
  return `E${code.slice(1)}`;
}
