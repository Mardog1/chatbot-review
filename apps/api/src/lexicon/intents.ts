import { skeleton, words } from "./normalize.js";

export type Category = "food" | "cafe" | "fuel" | "beauty" | "cinema" | "shop" | "pharmacy" | "gym" | "bar" | "health" | "auto" | "bank" | "service";

export const CATEGORY_LABEL: Record<Category, string> = {
  food: "хоолны газар",
  cafe: "кофе шоп",
  fuel: "шатахуун түгээх станц",
  beauty: "гоо сайхны газар",
  cinema: "кино театр",
  shop: "дэлгүүр",
  pharmacy: "эмийн сан",
  gym: "фитнесс, спорт заал",
  bar: "баар, паб",
  health: "эмнэлэг",
  auto: "авто үйлчилгээ",
  bank: "банк, ATM",
  service: "үйлчилгээний газар",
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
  // "jim" нь "жимс"-тэй давхцах тул оруулаагүй.
  gym: ["gym", "gim", "fitnes", "fitness", "bieiin tamir", "bie tamir", "dasgal", "sport", "trenaj", "krossfit", "crossfit", "ioga", "yoga", "joga", "zumba", "boks", "barild", "baruil", "djim", "pilates", "pilatis", "bassein", "usan san", "mosun gulguur"],
  bar: ["baar", "pivo", "beer", "shar ais", "shar airag", "lounge", "launj", "nightclub", "shoni klub", "klub", "club", "paab"],
  health: ["emneleg", "emnelg", "klinik", "clinic", "hospital", "shudni", "shud", "dentist", "emch", "uzlege", "shinjilgee"],
  auto: ["avto", "auto", "mashin", "car wash", "dugui", "selbeg", "shinomont", "motor"],
  bank: ["bank", "valyut", "valiut", "valut", "belen mongo", "mongo solih", "hansh"],
  service: ["himi tsever", "himi", "oyodol", "oedol", "gutal zasvar", "tulhuur", "shuudan", "post", "optik", "nud shil", "mal emneleg", "veterinar", "utas zasvar", "foto", "hevle", "huvila", "huvil", "copy", "ugaalgiin gazar", "laundry", "zasvar", "uschin", "us zasal", "massaj", "massage", "saun"],
};

/** Богино тул бүтэн үгээр л танина ("bar" нь "baraa"-тай давхцахгүйн тулд). */
const EXACT_WORDS: Record<string, Category> = { em: "pharmacy", bar: "bar", pab: "bar", pub: "bar", atm: "bank", gym: "gym", jim: "gym" };

/** Бүх ангиллын түлхүүр үгс нэг жагсаалтаар (байршлын нэрээс ялгахад). */
export const CATEGORY_WORDS_FLAT: string[] = Object.values(CATEGORY_WORDS).flat();

const GREETING = ["sain uu", "sain bain", "sn uu", "snuu", "sainuu", "hi", "hello", "helo", "hey", "mend", "privet", "yo"];
const THANKS = ["bayarlalaa", "bayarla", "bayrla", "baylalaa", "thanks", "thank", "thx", "merci", "mersi", "gaihaltai"];
const HELP = ["tuslamj", "tusl", "help", "yu chadah", "yu hiij chadah", "chi hen", "chi yu ve"];
export const RATING_WORDS = ["revi", "unelgee", "sain", "ondor", "best", "shildeg", "goy", "top", "rating", "unelgeetei"];
const NEAR = ["oir", "oirhon", "oirolts", "haana", "near", "nearby", "end", "zam"];

const startsAny = (w: string, list: string[]) => list.some((k) => w.startsWith(k));
const containsPhrase = (s: string, list: string[]) => list.some((p) => p.includes(" ") && s.includes(p));

export function detectCategory(text: string): Category | null {
  const s = skeleton(text);
  const ws = s.split(" ");
  for (const [cat, keys] of Object.entries(CATEGORY_WORDS) as [Category, string[]][]) {
    if (containsPhrase(s, keys) || ws.some((w) => keys.some((k) => !k.includes(" ") && w.startsWith(k)))) return cat;
  }
  // "эм", "бар", "ATM" гэх мэт богино үгийг бүтэн үгээр л танина.
  for (const w of ws) if (EXACT_WORDS[w]) return EXACT_WORDS[w];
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
