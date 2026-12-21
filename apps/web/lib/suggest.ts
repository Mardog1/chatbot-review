// Chat-ын жишээ/саналууд: browser дотор дүрмээр (Claude-гүй, бичсэн текстийг серверт илгээхгүй).
// Зөвхөн chat одоо хариулж чадах зүйлийг санал болгоно. Шинэ санал нэмэх бол POOL-д нэмнэ.

const CYR: Record<string, string> = {
  а: "a",
  б: "b",
  в: "v",
  г: "g",
  д: "d",
  е: "e",
  ё: "yo",
  ж: "j",
  з: "z",
  и: "i",
  й: "i",
  к: "k",
  л: "l",
  м: "m",
  н: "n",
  о: "o",
  ө: "o",
  п: "p",
  р: "r",
  с: "s",
  т: "t",
  у: "u",
  ү: "u",
  ф: "f",
  х: "h",
  ц: "ts",
  ч: "ch",
  ш: "sh",
  щ: "sh",
  ъ: "",
  ы: "i",
  ь: "",
  э: "e",
  ю: "yu",
  я: "ya",
};
/** api-ийн `lexicon/normalize.ts`-тэй ижил: кирилл/латиныг нэг хэлбэрт. */
export function skeleton(input: string): string {
  return [...input.toLowerCase().normalize("NFC")]
    .map((ch) => CYR[ch] ?? ch)
    .join("")
    .replace(/kh/g, "h")
    .replace(/x/g, "h")
    .replace(/w/g, "v")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/(.)\1{2,}/g, "$1$1")
    .replace(/\s+/g, " ")
    .trim();
}

import { emergencyKind } from "./emergency";

type Cat =
  | "food"
  | "cafe"
  | "fuel"
  | "beauty"
  | "cinema"
  | "shop"
  | "pharmacy"
  | "gym"
  | "bar"
  | "health"
  | "auto"
  | "bank"
  | "service"
  | "game"
  | "karaoke"
  | "leisure"
  | "place"
  | "product";
interface Sug {
  text: string;
  cat: Cat;
  keys: string[];
  /** Аль цагт илүүд үзэх (цаг, 0-23). */
  hours?: [number, number];
}

const POOL: Sug[] = [
  { text: "Ойрхон кофе шоп", cat: "cafe", keys: ["kofe", "kofi", "coffee", "kafe", "latte", "tsai"], hours: [6, 11] },
  { text: "Өглөөний цай уух газар", cat: "cafe", keys: ["ogloo", "tsai", "breakfast"], hours: [6, 10] },
  { text: "Үдийн хоол хаана идэх вэ?", cat: "food", keys: ["udi", "hool", "lunch", "lanch", "ideh"], hours: [11, 15] },
  { text: "Үнэлгээ сайтай хоолны газар", cat: "food", keys: ["hool", "restor", "unelgee", "sain", "food", "guanz"] },
  { text: "Ойрхон пицца", cat: "food", keys: ["pitsa", "pizza", "pits"] },
  { text: "Ойрхон бууз, хуушуур", cat: "food", keys: ["buuz", "huushuur", "guanz"] },
  { text: "Оройн хоолны газар", cat: "food", keys: ["oroi", "hool", "dinner"], hours: [17, 23] },
  {
    text: "Ойрхон шатахуун",
    cat: "fuel",
    keys: ["shatah", "benzin", "benz", "dizel", "tulsh", "kolonk", "ai92", "ai95"],
  },
  { text: "Хамгийн ойрхон бензин колонк", cat: "fuel", keys: ["benz", "kolonk", "shatah"] },
  { text: "Гоо сайхны дэлгүүр", cat: "beauty", keys: ["goo", "kosmet", "krem", "beauty", "salon"] },
  { text: "Ойрхон гоо сайхны салон", cat: "beauty", keys: ["salon", "us", "manikur", "goo"] },
  { text: "Ойрхон кино театр", cat: "cinema", keys: ["kino", "cinema", "movie", "film"], hours: [16, 23] },
  { text: "Ойрхон дэлгүүр", cat: "shop", keys: ["delguur", "market", "supermarket", "mart", "shop", "zah"] },
  { text: "Шөнийн дэлгүүр", cat: "shop", keys: ["shon", "delguur", "24"], hours: [21, 24] },
  { text: "24 цагийн эмийн сан", cat: "pharmacy", keys: ["24", "shon", "em", "emiin"], hours: [20, 24] },
  { text: "24 цаг ажилладаг газрууд", cat: "shop", keys: ["24", "shon", "tsag"] },
  { text: "Ойрхон эмийн сан", cat: "pharmacy", keys: ["em", "emiin", "aptek", "pharmacy"] },
  { text: "Ойрхон фитнесс, gym", cat: "gym", keys: ["gym", "fitnes", "sport", "dasgal", "bieiin", "trenaj"] },
  { text: "Ойрхон PC тоглоомын газар", cat: "game", keys: ["pc", "game", "geim", "togloom", "internet"] },
  { text: "Зугаа цэнгэлийн газрууд", cat: "leisure", keys: ["zugaa", "tsengel", "togloomiin tuv", "amral"] },
  { text: "Ойрхон боулинг", cat: "leisure", keys: ["bowl", "boul", "bouling", "boling"], hours: [12, 24] },
  { text: "Ойрхон биллиард", cat: "leisure", keys: ["bili", "billi", "bily"], hours: [12, 24] },
  { text: "Батут, хүүхдийн тоглоомын төв", cat: "leisure", keys: ["batut", "trampol", "huuhd", "togloomiin"] },
  { text: "Теннисний заал", cat: "leisure", keys: ["tenis", "tennis"] },
  { text: "Hiking хийх газар", cat: "leisure", keys: ["hik", "haik", "uul", "aylal", "avir"] },
  { text: "Ойрхон караоке", cat: "karaoke", keys: ["karaok", "karaoke", "duu"], hours: [17, 24] },
  { text: "Ойрхон баар, паб", cat: "bar", keys: ["baar", "pab", "pub", "pivo", "beer", "klub"], hours: [17, 24] },
  { text: "Ойрхон эмнэлэг", cat: "health", keys: ["emneleg", "klinik", "emch", "hospital"] },
  { text: "Шүдний эмнэлэг", cat: "health", keys: ["shud", "dentist"] },
  { text: "Ойрхон машин угаалга", cat: "auto", keys: ["mashin", "avto", "ugaalga", "car"] },
  { text: "Ойрхон авто засвар", cat: "auto", keys: ["avto", "zasvar", "dugui", "selbeg"] },
  { text: "Хамгийн ойрхон ATM", cat: "bank", keys: ["atm", "bank", "belen", "mongo"] },
  { text: "Ойрхон үсчин", cat: "service", keys: ["uschin", "us", "zasal"] },
  { text: "Хими цэвэрлэгээ хаана байна?", cat: "service", keys: ["himi", "tsever", "ugaalgiin"] },
  {
    text: "Үнэлгээ сайтай спорт заал",
    cat: "gym",
    keys: ["sport", "zaal", "ioga", "yoga", "boks", "barild"],
    hours: [6, 22],
  },
  { text: "Би 1-р хороололд байна", cat: "place", keys: ["bi", "1", "horoo", "bain"] },
  { text: "Би Хархорин орчим байна", cat: "place", keys: ["har", "hor", "harhorin", "bi"] },
  { text: "Би Сансар орчим байна", cat: "place", keys: ["sans", "bi"] },
  { text: "Би Зайсанд байна", cat: "place", keys: ["zais", "bi"] },
  { text: "Би 3, 4-р хороололд байна", cat: "place", keys: ["3", "4", "horoo"] },
  { text: "Би Нарантуул орчим байна", cat: "place", keys: ["naran", "har zah"] },
  { text: "Би Их дэлгүүрийн хажууд байна", cat: "place", keys: ["ih", "delguur"] },
  { text: "Гоо сайхны бараа санал болго", cat: "product", keys: ["goo", "baraa", "kosmet", "suggest", "sanal"] },
  { text: "Хуурай арьсанд ямар тос тохирох вэ?", cat: "product", keys: ["tos", "krem", "ars", "huurai", "nuur"] },
  { text: "Үнэлгээ сайтай шампунь", cat: "product", keys: ["shamp", "us", "kondits"] },
  { text: "Бараанд review үлдээх", cat: "product", keys: ["revi", "baraa", "uldee", "unel", "buteegd"] },
  { text: "Барааны review яаж хийх вэ?", cat: "product", keys: ["zaavar", "yaj", "revi", "baraa"] },
  { text: "Байршил буруу байна", cat: "place", keys: ["bairsh", "buruu", "location", "bairlal"] },
];

const EMOJI: Record<Cat, string> = {
  food: "🍜",
  cafe: "☕",
  fuel: "⛽",
  beauty: "💄",
  cinema: "🎬",
  shop: "🛒",
  pharmacy: "💊",
  gym: "🏋️",
  bar: "🍺",
  health: "🏥",
  auto: "🚗",
  bank: "🏦",
  service: "🧺",
  game: "🎮",
  karaoke: "🎤",
  leisure: "🎳",
  place: "📍",
  product: "🧴",
};
const withEmoji = (s: Sug) => `${EMOJI[s.cat]} ${s.text}`;
/** Харуулах chip-ийн текстээс илгээх текстийг гаргана. */
export const chipText = (chip: string) => chip.slice(chip.indexOf(" ") + 1);

const inHours = (s: Sug, h: number) => !s.hours || (h >= s.hours[0] && h < s.hours[1]);

/** Юу ч бичээгүй үед: цагт тохирсон, ээлжлэн солигдох жишээнүүд (`tick` өсөхөд солигдоно). */
export function defaultChips(tick: number, now = new Date()): string[] {
  const h = now.getHours();
  const timely = POOL.filter((s) => s.cat !== "place" && s.cat !== "product" && s.hours && inHours(s, h));
  const rest = POOL.filter((s) => s.cat !== "place" && s.cat !== "product" && !s.hours);
  const pool = [...timely, ...rest];
  const products = POOL.filter((x) => x.cat === "product");
  const out: Sug[] = [...timely.slice(0, 1), products[tick % products.length]!];
  for (let i = 0; out.length < 4 && i < pool.length; i++) {
    const s = pool[(tick * 2 + i) % pool.length]!;
    if (!out.includes(s) && !out.some((o) => o.cat === s.cat)) out.push(s);
  }
  return out.map(withEmoji);
}

/** Бичих талбарын жишээ текст (ээлжлэн). */
export function placeholder(tick: number): string {
  const list = [
    "Жишээ: ойрхон шатахуун…",
    "Жишээ: би 1-р хороололд байна",
    "Жишээ: үнэлгээ сайтай хоолны газар",
    "Жишээ: ойрхон эмийн сан",
    "Жишээ: kofe shop oirhon",
  ];
  return list[tick % list.length]!;
}

/** Утга агуулаагүй түгээмэл үгс ("би", "хаана", "байна"): санал сонгоход тооцохгүй.
 *  Өмнө нь сүүлийн үг "haana" байхад "Үдийн хоол хаана идэх", "Хими цэвэрлэгээ хаана" гарч байсан (эзэмшигч 2026-12-21). */
const STOP = new Set([
  "bi",
  "ta",
  "bid",
  "haana",
  "hana",
  "haa",
  "bain",
  "baina",
  "baigaa",
  "bna",
  "oir",
  "oirhon",
  "oirhn",
  "yamar",
  "ve",
  "be",
  "gazar",
  "gazr",
  "sain",
  "hamgiin",
  "ene",
  "ter",
  "nadad",
  "nad",
  "hereg",
  "heregtei",
  "uu",
  "yu",
  "yuu",
  "ali",
  "bol",
  "ch",
  "l",
  "geh",
  "med",
  "medeh",
  "hus",
  "huseh",
  "sanal",
  "bolgo",
]);

/** Яаралтай тусламж (api `lexicon/emergency.ts`-тэй ижил санаа): эхлээд 103, дараа нь эмнэлэг. */
/** Яаралтай тусламж (цус алдах, ухаан алдах, осол ...): api-тай ижил дүрэм, `lib/emergency.ts`. */
export function isUrgent(input: string): boolean {
  return emergencyKind(input) !== null;
}
export const URGENT_CHIPS = ["🚑 103 руу залгах", "🏥 Яаралтай эмнэлэг", "💊 Ойрхон эмийн сан"];
const FIRE_CHIPS = ["🔥 101 руу залгах", "🚑 103 руу залгах"];
const CRISIS_CHIPS = ["📞 1800-2000 руу залгах", "🚑 103 руу залгах"];
export function urgentChips(input: string): string[] {
  const k = emergencyKind(input);
  return k === "crisis" ? CRISIS_CHIPS : k === "fire" ? FIRE_CHIPS : k ? URGENT_CHIPS : [];
}
/** "🚑 103 руу залгах" гэх мэт залгах товч бол утасны дугаар. */
export function chipCall(chip: string): string | null {
  const m = /^(?:🚑|🔥|📞) ([\d-]+) руу залгах$/u.exec(chip);
  return m ? m[1].replace(/-/g, "") : null;
}

/** Бичиж байх үед: бичсэн үгэнд таарах саналууд (кирилл, латин). Бүх утгатай үгийг тооцно, зөвхөн сүүлийнхийг биш. */
export function completeChips(input: string, h = new Date().getHours()): string[] {
  const s = skeleton(input);
  if (s.length < 2) return [];
  if (isUrgent(input)) return urgentChips(input);
  const content = s.split(" ").filter((w) => w.length >= 2 && !STOP.has(w));
  if (!content.length) return [];
  const scored = POOL.map((sug) => {
    const sk = skeleton(sug.text);
    const skWords = sk.split(" ");
    let score = 0;
    if (sk.startsWith(s)) score += 5;
    else if (s.length >= 4 && sk.includes(s)) score += 4;
    for (const w of content) {
      if (sug.keys.some((k) => k.startsWith(w) || (w.length >= 3 && k.length >= 2 && w.startsWith(k)))) score += 3;
      else if (skWords.some((x) => !STOP.has(x) && x.startsWith(w))) score += 2;
    }
    if (score && inHours(sug, h) && sug.hours) score += 1;
    return { sug, score };
  })
    .filter((x) => x.score >= 3)
    .sort((a, b) => b.score - a.score);
  // Нэг ангиллаас хоёроос илүүг гаргахгүй (олон төрлийн санал).
  const out: Sug[] = [];
  for (const x of scored) {
    if (out.length >= 4) break;
    if (out.filter((o) => o.cat === x.sug.cat).length < 2) out.push(x.sug);
  }
  return out.map(withEmoji);
}

function catOf(text: string): Cat | null {
  const ws = skeleton(text).split(" ");
  for (const sug of POOL)
    if (sug.cat !== "place" && sug.keys.some((k) => k.length >= 3 && ws.some((w) => w.startsWith(k)))) return sug.cat;
  return null;
}

const LABEL: Record<Exclude<Cat, "place">, string> = {
  product: "бараа",
  food: "хоолны газар",
  cafe: "кофе шоп",
  fuel: "шатахуун",
  beauty: "гоо сайхны газар",
  cinema: "кино театр",
  shop: "дэлгүүр",
  pharmacy: "эмийн сан",
  gym: "фитнесс",
  bar: "баар",
  health: "эмнэлэг",
  auto: "авто үйлчилгээ",
  bank: "банк, ATM",
  service: "үйлчилгээний газар",
  game: "PC тоглоомын газар",
  karaoke: "караоке",
  leisure: "зугаа цэнгэлийн газар",
};

/** Хариултын дараа: сүүлийн асуултын ангиллаар дараагийн алхам. */
export function followUpChips(lastUserText: string | null, tick: number): string[] {
  // Яаралтай асуултын дараа хоол, гоо сайхны санал гаргахгүй.
  if (lastUserText && isUrgent(lastUserText)) return urgentChips(lastUserText);
  const cat = lastUserText ? catOf(lastUserText) : null;
  if (cat === "product")
    return [
      "🧴 Гоо сайхны бараа санал болго",
      "⭐ Бараанд review үлдээх",
      "❓ Барааны review яаж хийх вэ?",
      ...defaultChips(tick).slice(2, 3),
    ];
  if (!cat || cat === "place") return defaultChips(tick).slice(0, 3).concat("📍 Байршил буруу байна");
  const label = LABEL[cat];
  const other = defaultChips(tick).find((c) => catOf(chipText(c)) !== cat);
  return [
    `⭐ Үнэлгээ сайтай ${label}`,
    `${EMOJI[cat]} Хамгийн ойрхон ${label}`,
    ...(other ? [other] : []),
    "📍 Байршил буруу байна",
  ];
}
