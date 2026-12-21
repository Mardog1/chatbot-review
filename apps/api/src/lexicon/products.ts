import { wants24h } from "./intents.js";
import { skeleton } from "./normalize.js";

// Бараа бүтээгдэхүүний асуултыг газрын асуултаас ялгах (skeleton хэлбэр, үгийн эхлэлээр).

export const PRODUCT_CATEGORIES = [
  "cosmetics",
  "skincare",
  "haircare",
  "perfume",
  "household",
  "electronics",
  "food",
  "other",
] as const;
export type ProductCategory = (typeof PRODUCT_CATEGORIES)[number];

export const PRODUCT_LABEL: Record<ProductCategory, string> = {
  cosmetics: "гоо сайхны бараа",
  skincare: "арьс арчилгааны бараа",
  haircare: "үс арчилгааны бараа",
  perfume: "үнэртэн",
  household: "гэр ахуйн бараа",
  electronics: "электрон бараа",
  food: "хүнсний бараа",
  other: "бараа",
};

const CATEGORY_WORDS: Record<Exclude<ProductCategory, "other">, string[]> = {
  skincare: [
    "nuurni tos",
    "tos",
    "krem",
    "serum",
    "toner",
    "lotion",
    "sunscreen",
    "naranii",
    "arsni",
    "arts",
    "skincare",
    "maska",
    "mask",
    "ugaalgiin hoos",
    "chiigshuul",
  ],
  cosmetics: [
    "goo saih",
    "goo saihni baraa",
    "kosmet",
    "cosmet",
    "makeup",
    "budag",
    "pomad",
    "uruulin",
    "tush",
    "tonal",
    "pudr",
    "lipstick",
    "mascara",
    "kushon",
    "cushion",
  ],
  haircare: ["shampun", "shampoo", "kondits", "usni tos", "usni"],
  perfume: ["unert", "parfum", "perfume", "duhi", "sunt"],
  household: ["ugaalgi", "nunj", "tsevrlegch", "ugaagch"],
  electronics: [
    "utas",
    "iphone",
    "samsung",
    "xiaomi",
    "notebook",
    "noutbuk",
    "laptop",
    "chihevch",
    "airpods",
    "gar tsag",
    "smart tsag",
    "smartwatch",
    "uhaalag tsag",
    "buguin tsag",
    "televiz",
    "tv",
  ],
  food: ["suu", "tarag", "talh", "shokolad", "undaa", "kofeni ur"],
};

/** Бараа гэдгийг шууд хэлсэн үгс. */
const PRODUCT_MARKERS = ["baraa", "buteegdehuun", "product", "brend", "brand", "model"];
/** "авах" нь бараа ч, газар ч байж болно ("бензин хаанаас авах"): газрын тэмдэг байвал газар. */
const BUY_WORDS = ["avah", "hudaldaj avah"];
/** Газар хайж байгаагийн тэмдэг: эдгээр байвал газрын асуулт гэж үзнэ. */
const PLACE_MARKERS = [
  "delguur",
  "salon",
  "gazar",
  "haana",
  "hana",
  "oir",
  "oirhon",
  "zah",
  "tov",
  "lombard",
  "aptek",
  "emiin san",
];
const REVIEW_WORDS = ["revi", "revyu", "rivyu", "unelgee ogoh", "unelgee ugu", "unel", "setgegdel", "sanal hus"];
const REVIEW_ACTION = ["hiih", "bichih", "uldeeh", "ogoh", "ugu", "nemeh", "hiie", "bichie", "uldeey"];
const HOWTO = ["zaavar", "yaj", "yaaj", "hervel", "alham"];
const ADVICE = [
  "suggest",
  "sanal",
  "zovlo",
  "zuvlu",
  "yamar",
  "ali ni",
  "aliig",
  "sain",
  "tohiroh",
  "tanilts",
  "recommend",
  "ug",
  "hel",
];

const has = (s: string, ws: string[], list: string[]) =>
  list.some((k) => (k.includes(" ") ? s.includes(k) : ws.some((w) => w.startsWith(k))));

export interface ProductIntent {
  category: ProductCategory | null;
  /** Бараанд review үлдээх гэж байна. */
  review: boolean;
  /** Яаж review хийхийг асууж байна. */
  howto: boolean;
  /** Зөвлөгөө, санал хүсч байна. */
  advice: boolean;
}

export function productCategory(text: string): ProductCategory | null {
  const s = skeleton(text);
  const ws = s.split(" ");
  for (const [cat, keys] of Object.entries(CATEGORY_WORDS) as [ProductCategory, string[]][])
    if (has(s, ws, keys)) return cat;
  return null;
}

/** Барааны асуулт мөн бол intent-ийг буцаана, газрын асуулт эсвэл тодорхойгүй бол null. */
export function detectProductIntent(text: string): ProductIntent | null {
  const s = skeleton(text);
  const ws = s.split(" ").filter(Boolean);
  const strong = has(s, ws, PRODUCT_MARKERS);
  const marker = strong || has(s, ws, BUY_WORDS);
  const category = productCategory(text);
  const review = has(s, ws, REVIEW_WORDS) && (has(s, ws, REVIEW_ACTION) || marker);
  const howto = has(s, ws, HOWTO);
  const advice = has(s, ws, ADVICE);
  // "24 цагийн шатахуун": ажиллах цаг асууж байна, бараа биш ("tsag" нь бугуйн цаг биш).
  const placeLike = (has(s, ws, PLACE_MARKERS) || wants24h(text)) && !strong;
  if (placeLike) return null;
  if (marker || (category && (advice || review || ws.length >= 3)))
    return { category: category ?? null, review, howto, advice };
  return null;
}
