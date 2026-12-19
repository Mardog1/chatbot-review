import { skeleton, words } from "./normalize.js";

export type Category = "food" | "cafe" | "fuel" | "beauty" | "cinema" | "shop" | "pharmacy";

export const CATEGORY_LABEL: Record<Category, string> = {
  food: "хоолны газар",
  cafe: "кофе шоп",
  fuel: "шатахуун түгээх станц",
  beauty: "гоо сайхны газар",
  cinema: "кино театр",
  shop: "дэлгүүр",
  pharmacy: "эмийн сан",
};

// Үгийн эхлэлээр таних түлхүүр үгс (skeleton хэлбэр).
const CATEGORY_WORDS: Record<Category, string[]> = {
  food: ["hool", "restor", "restar", "resturan", "food", "ideh", "idmeer", "guanz", "pizza", "pitsa", "burger", "lunch", "budaa", "huushuur", "buuz", "lanch", "oroi hool"],
  cafe: ["kofe", "kofi", "coffee", "cafe", "kafe", "latte", "americano", "tsai uuh"],
  fuel: ["shatah", "benzin", "dizel", "fuel", "petrol", "shts", "kolonk", "ai92", "ai95", "tulsh"],
  beauty: ["goo", "kosmet", "cosmet", "beauty", "salon", "makeup", "nuur budal", "krem", "manikur", "us zasal"],
  cinema: ["kino", "cinema", "movie", "film"],
  shop: ["delguur", "supermarket", "market", "zah", "hudaldaa", "mart", "shop"],
  pharmacy: ["emiin", "aptek", "pharmacy", "apteek"],
};

/** Бүх ангиллын түлхүүр үгс нэг жагсаалтаар (байршлын нэрээс ялгахад). */
export const CATEGORY_WORDS_FLAT: string[] = Object.values(CATEGORY_WORDS).flat();

const GREETING = ["sain uu", "sain bain", "sn uu", "snuu", "sainuu", "hi", "hello", "helo", "hey", "mend", "privet", "yo"];
const THANKS = ["bayarlalaa", "bayarla", "bayrla", "baylalaa", "thanks", "thank", "thx", "merci", "mersi", "gaihaltai"];
const HELP = ["tuslamj", "tusl", "help", "yu chadah", "yu hiij chadah", "chi hen", "chi yu ve"];
export const RATING_WORDS = ["review", "unelgee", "sain", "ondor", "best", "shildeg", "goy", "top", "rating", "unelgeetei"];
const NEAR = ["oir", "oirhon", "oirolts", "haana", "near", "nearby", "end", "zam"];

const startsAny = (w: string, list: string[]) => list.some((k) => w.startsWith(k));
const containsPhrase = (s: string, list: string[]) => list.some((p) => p.includes(" ") && s.includes(p));

export function detectCategory(text: string): Category | null {
  const s = skeleton(text);
  const ws = s.split(" ");
  for (const [cat, keys] of Object.entries(CATEGORY_WORDS) as [Category, string[]][]) {
    if (containsPhrase(s, keys) || ws.some((w) => keys.some((k) => !k.includes(" ") && w.startsWith(k)))) return cat;
  }
  // "эм" гэх мэт богино үгийг бүтэн үгээр л танина.
  if (ws.includes("em")) return "pharmacy";
  return null;
}

export function wantsRating(text: string): boolean {
  return words(text).some((w) => startsAny(w, RATING_WORDS));
}

export function mentionsNear(text: string): boolean {
  return words(text).some((w) => startsAny(w, NEAR));
}

export type SmallTalk = "greeting" | "thanks" | "help";

/** Богино, түгээмэл мессежийг LLM-гүйгээр таних. */
export function detectSmallTalk(text: string): SmallTalk | null {
  const s = skeleton(text);
  const ws = s.split(" ").filter(Boolean);
  if (!ws.length || ws.length > 5) return null;
  if (detectCategory(text)) return null;
  const match = (list: string[]) => list.some((p) => (p.includes(" ") ? s.includes(p) : ws.some((w) => w === p || (p.length >= 5 && w.startsWith(p)))));
  if (match(THANKS)) return "thanks";
  if (match(HELP)) return "help";
  if (match(GREETING)) return "greeting";
  return null;
}

const KEYBOARD_RUNS = ["asdf", "sdfg", "dfgh", "fghj", "ghjk", "hjkl", "qwer", "wert", "erty", "rtyu", "tyui", "zxcv", "xcvb", "cvbn", "йцук", "цуке", "фыва", "ывап", "вапр", "ячсм", "чсми"];

/** Утгагүй текст: эгшиггүй, нэг тэмдэгт олон давтсан, гарын товчлуурын дараалал, зөвхөн тэмдэгт/тоо. */
export function isGibberish(text: string): boolean {
  const raw = text.toLowerCase().replace(/\s+/g, "");
  if (!raw) return true;
  if (/(.)\1{5,}/u.test(raw)) return true;
  if (KEYBOARD_RUNS.some((k) => raw.includes(k))) return true;
  const s = skeleton(text).replace(/\s/g, "");
  const letters = s.replace(/[0-9]/g, "");
  if (!letters.length) return !/\p{Extended_Pictographic}/u.test(text); // зөвхөн emoji бол утгагүй гэж үзэхгүй
  if (letters.length >= 4) {
    const vowels = (letters.match(/[aeiou]/g) ?? []).length;
    if (vowels / letters.length < 0.15) return true;
  }
  return false;
}
