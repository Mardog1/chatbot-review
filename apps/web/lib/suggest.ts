import { type Category, categoryMeta } from "./categories";
import { emergencyKind } from "./emergency";
import { en } from "./i18n/en";
import { type Messages, mn } from "./i18n/mn";
import { skeleton } from "./skeleton";

// Chat-ын жишээ/саналууд: browser дотор дүрмээр (Claude-гүй, бичсэн текстийг серверт илгээхгүй).
// Зөвхөн chat одоо хариулж чадах зүйлийг санал болгоно. Шинэ санал нэмэх бол POOL-д мөр, `t.suggest.pool`-д
// таван хэлний текстийг нэмнэ (apps/api/test/i18n.test.ts хэл бүрийн текстийг chat таньдаг эсэхийг шалгана).

type Cat = Category | "place" | "product";
interface Sug {
  /** `t.suggest.pool`-ийн түлхүүр. */
  key: keyof Messages["suggest"]["pool"];
  cat: Cat;
  /** Монголоор (кирилл, латин) бичихэд таарах үгс; бусад хэлэнд орчуулсан текстээр нь таарна. */
  keys: string[];
  /** Аль цагт илүүд үзэх (цаг, 0-23). */
  hours?: [number, number];
}

const POOL: Sug[] = [
  { key: "cafe", cat: "cafe", keys: ["kofe", "kofi", "coffee", "kafe", "latte", "tsai"], hours: [6, 11] },
  { key: "morningTea", cat: "cafe", keys: ["ogloo", "tsai", "breakfast"], hours: [6, 10] },
  { key: "lunch", cat: "food", keys: ["udi", "hool", "lunch", "lanch", "ideh"], hours: [11, 15] },
  { key: "topFood", cat: "food", keys: ["hool", "restor", "unelgee", "sain", "food", "guanz"] },
  { key: "pizza", cat: "food", keys: ["pitsa", "pizza", "pits"] },
  { key: "buuz", cat: "food", keys: ["buuz", "huushuur", "guanz"] },
  { key: "dinner", cat: "food", keys: ["oroi", "hool", "dinner"], hours: [17, 23] },
  {
    key: "fuel",
    cat: "fuel",
    keys: ["shatah", "benzin", "benz", "dizel", "tulsh", "kolonk", "ai92", "ai95"],
  },
  { key: "nearestFuel", cat: "fuel", keys: ["benz", "kolonk", "shatah"] },
  { key: "beautyShop", cat: "beauty", keys: ["goo", "kosmet", "krem", "beauty", "salon"] },
  { key: "salon", cat: "beauty", keys: ["salon", "us", "manikur", "goo"] },
  { key: "cinema", cat: "cinema", keys: ["kino", "cinema", "movie", "film"], hours: [16, 23] },
  { key: "shop", cat: "shop", keys: ["delguur", "market", "supermarket", "mart", "shop", "zah"] },
  { key: "nightShop", cat: "shop", keys: ["shon", "delguur", "24"], hours: [21, 24] },
  { key: "pharmacy24", cat: "pharmacy", keys: ["24", "shon", "em", "emiin"], hours: [20, 24] },
  { key: "open24", cat: "shop", keys: ["24", "shon", "tsag"] },
  { key: "pharmacy", cat: "pharmacy", keys: ["em", "emiin", "aptek", "pharmacy"] },
  { key: "gym", cat: "gym", keys: ["gym", "fitnes", "sport", "dasgal", "bieiin", "trenaj"] },
  { key: "game", cat: "game", keys: ["pc", "game", "geim", "togloom", "internet"] },
  { key: "leisure", cat: "leisure", keys: ["zugaa", "tsengel", "togloomiin tuv", "amral"] },
  { key: "bowling", cat: "leisure", keys: ["bowl", "boul", "bouling", "boling"], hours: [12, 24] },
  { key: "billiard", cat: "leisure", keys: ["bili", "billi", "bily"], hours: [12, 24] },
  { key: "trampoline", cat: "leisure", keys: ["batut", "trampol", "huuhd", "togloomiin"] },
  { key: "tennis", cat: "leisure", keys: ["tenis", "tennis"] },
  { key: "hiking", cat: "leisure", keys: ["hik", "haik", "uul", "aylal", "avir"] },
  { key: "karaoke", cat: "karaoke", keys: ["karaok", "karaoke", "duu"], hours: [17, 24] },
  { key: "bar", cat: "bar", keys: ["baar", "pab", "pub", "pivo", "beer", "klub"], hours: [17, 24] },
  { key: "hospital", cat: "health", keys: ["emneleg", "klinik", "emch", "hospital"] },
  { key: "dentist", cat: "health", keys: ["shud", "dentist"] },
  { key: "carWash", cat: "auto", keys: ["mashin", "avto", "ugaalga", "car"] },
  { key: "carRepair", cat: "auto", keys: ["avto", "zasvar", "dugui", "selbeg"] },
  { key: "atm", cat: "bank", keys: ["atm", "bank", "belen", "mongo"] },
  { key: "hairdresser", cat: "service", keys: ["uschin", "us", "zasal"] },
  { key: "dryCleaning", cat: "service", keys: ["himi", "tsever", "ugaalgiin"] },
  {
    key: "topGym",
    cat: "gym",
    keys: ["sport", "zaal", "ioga", "yoga", "boks", "barild"],
    hours: [6, 22],
  },
  { key: "at1", cat: "place", keys: ["bi", "1", "horoo", "bain"] },
  { key: "atKharkhorin", cat: "place", keys: ["har", "hor", "harhorin", "bi"] },
  { key: "atSansar", cat: "place", keys: ["sans", "bi"] },
  { key: "atZaisan", cat: "place", keys: ["zais", "bi"] },
  { key: "at34", cat: "place", keys: ["3", "4", "horoo"] },
  { key: "atNarantuul", cat: "place", keys: ["naran", "har zah"] },
  { key: "atDepartmentStore", cat: "place", keys: ["ih", "delguur"] },
  { key: "cosmetics", cat: "product", keys: ["goo", "baraa", "kosmet", "suggest", "sanal"] },
  { key: "drySkin", cat: "product", keys: ["tos", "krem", "ars", "huurai", "nuur"] },
  { key: "shampoo", cat: "product", keys: ["shamp", "us", "kondits"] },
  { key: "reviewProduct", cat: "product", keys: ["revi", "baraa", "uldee", "unel", "buteegd"] },
  { key: "howReviewProduct", cat: "product", keys: ["zaavar", "yaj", "revi", "baraa"] },
  { key: "wrongLocation", cat: "place", keys: ["bairsh", "buruu", "location", "bairlal"] },
];

const emojiOf = (cat: Cat) => (cat === "place" ? "📍" : cat === "product" ? "🧴" : categoryMeta(cat).emoji);
const chipOf = (s: Sug, t: Messages) => `${emojiOf(s.cat)} ${t.suggest.pool[s.key]}`;
/** Харуулах chip-ийн текстээс илгээх текстийг гаргана. */
export const chipText = (chip: string) => chip.slice(chip.indexOf(" ") + 1);

const inHours = (s: Sug, h: number) => !s.hours || (h >= s.hours[0] && h < s.hours[1]);

/** Юу ч бичээгүй үед: цагт тохирсон, ээлжлэн солигдох жишээнүүд (`tick` өсөхөд солигдоно). */
function defaults(tick: number, now = new Date()): Sug[] {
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
  return out;
}

/** Бичих талбарын жишээ текст (ээлжлэн). */
export function placeholder(tick: number, t: Messages): string {
  const list = t.suggest.placeholders;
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

/** Яаралтай тусламж (цус алдах, ухаан алдах, осол ...): api-тай ижил дүрэм, `lib/emergency.ts`. */
export function isUrgent(input: string): boolean {
  return emergencyKind(input) !== null;
}
export function urgentChips(input: string, t: Messages): string[] {
  const kind = emergencyKind(input);
  const ambulance = `🚑 ${t.chat.call("103")}`;
  if (kind === "crisis") return [`📞 ${t.chat.call("1800-2000")}`, ambulance];
  if (kind === "fire") return [`🔥 ${t.chat.call("101")}`, ambulance];
  return kind ? [ambulance, `🏥 ${t.suggest.hospital}`, `💊 ${t.suggest.pool.pharmacy}`] : [];
}
/** "🚑 103 руу залгах" гэх мэт залгах товч бол утасны дугаар (эдгээр emoji-г зөвхөн залгах товч хэрэглэнэ). */
export function chipCall(chip: string): string | null {
  const m = /^(?:🚑|🔥|📞) \D*([\d-]+)/u.exec(chip);
  return m ? m[1]!.replace(/-/g, "") : null;
}

/** Монгол (кирилл, латин) бичвэрт таарах оноо. Бүх утгатай үгийг тооцно, зөвхөн сүүлийнхийг биш. */
function mongolianScorer(input: string): ((sug: Sug) => number) | null {
  const s = skeleton(input);
  if (s.length < 2) return null;
  const content = s.split(" ").filter((w) => w.length >= 2 && !STOP.has(w));
  if (!content.length) return null;
  return (sug) => {
    const sk = skeleton(mn.suggest.pool[sug.key]);
    const skWords = sk.split(" ");
    let score = 0;
    if (sk.startsWith(s)) score += 5;
    else if (s.length >= 4 && sk.includes(s)) score += 4;
    for (const w of content) {
      if (sug.keys.some((k) => k.startsWith(w) || (w.length >= 3 && k.length >= 2 && w.startsWith(k)))) score += 3;
      else if (skWords.some((x) => !STOP.has(x) && x.startsWith(w))) score += 2;
    }
    return score;
  };
}

/** Гадаад хэлний "ойрхон", "хаана", "санал болго" мэт бүх саналд байдаг үгс: таарсан гэж тооцохгүй. */
const FOREIGN_STOP =
  /\b(near(by|est)?|closest|where|what|which|can|could|get|the|for|i|i'?m|am|is|are|an|to|in|on|at|of|my|me|good|best|top|rated|find|want|need|looking|places?|recommend|please|how|do|and|or)\b|近くの?|近い|いちばん|一番|評価の高い|おすすめの?|どこ|にいます|附近的?|最近的?|评价高的|推荐|哪里|我在|가까운|가장|근처(에)?|평점|좋은|추천|어디|있어요/gi;
const CJK = /[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/;

/** Бусад хэл: орчуулсан текстэй үгийн эхлэлээр, хятад/япон/солонгос бичвэрийг хоёр тэмдэгтийн хосоор харьцуулна. */
function foreignScorer(input: string, t: Messages): ((sug: Sug) => number) | null {
  const text = input.toLowerCase().replace(FOREIGN_STOP, " ");
  const tokens = text.split(/[\s、，。,.?？!！]+/).flatMap((w) => {
    if (!CJK.test(w)) return w.length >= 2 ? [w] : [];
    return w.length <= 2 ? [w] : Array.from({ length: w.length - 1 }, (_, i) => w.slice(i, i + 2));
  });
  if (!tokens.length) return null;
  return (sug) => {
    const own = t.suggest.pool[sug.key].toLowerCase();
    // Япон, хятад, солонгос хэрэглэгч англиар бичиж болно ("coffee").
    const words = `${own} ${en.suggest.pool[sug.key].toLowerCase()}`.replace(FOREIGN_STOP, " ").split(/[\s,.?'-]+/);
    return tokens.reduce(
      (sum, w) => sum + ((CJK.test(w) ? own.includes(w) : words.some((x) => x.startsWith(w))) ? 3 : 0),
      0,
    );
  };
}

/** Бичиж байх үед: бичсэн үгэнд таарах саналууд. */
export function completeChips(input: string, t: Messages, h = new Date().getHours()): string[] {
  if (isUrgent(input)) return urgentChips(input, t);
  const score = t === mn ? mongolianScorer(input) : foreignScorer(input, t);
  if (!score) return [];
  const scored = POOL.map((sug) => ({ sug, score: score(sug) }))
    .map((x) => (x.score && x.sug.hours && inHours(x.sug, h) ? { ...x, score: x.score + 1 } : x))
    .filter((x) => x.score >= 3)
    .sort((a, b) => b.score - a.score);
  // Нэг ангиллаас хоёроос илүүг гаргахгүй (олон төрлийн санал).
  const out: Sug[] = [];
  for (const x of scored) {
    if (out.length >= 4) break;
    if (out.filter((o) => o.cat === x.sug.cat).length < 2) out.push(x.sug);
  }
  return out.map((s) => chipOf(s, t));
}

function catOf(text: string): Cat | null {
  const ws = skeleton(text).split(" ");
  for (const sug of POOL)
    if (sug.cat !== "place" && sug.keys.some((k) => k.length >= 3 && ws.some((w) => w.startsWith(k)))) return sug.cat;
  return null;
}

/** Нэг ангиллын дараа асуух магадлалтай өөр ангилал (хоолны дараа кофе, бензиний дараа угаалга г.м.). */
const RELATED: Partial<Record<Category, Category[]>> = {
  food: ["cafe", "bar"],
  cafe: ["food", "shop"],
  bar: ["karaoke", "food"],
  karaoke: ["bar", "food"],
  cinema: ["food", "cafe"],
  fuel: ["auto", "shop"],
  auto: ["fuel", "shop"],
  gym: ["cafe", "food"],
  beauty: ["service", "shop"],
  service: ["beauty", "shop"],
  pharmacy: ["health", "shop"],
  health: ["pharmacy", "food"],
  shop: ["pharmacy", "food"],
  game: ["food", "cafe"],
  leisure: ["food", "cafe"],
  bank: ["shop", "food"],
};

/**
 * Хариултын дараа: яриан дээр тулгуурласан дараагийн алхам (эзэмшигч 2026-12-23: "өмнөх chat-аас нь хамаарч").
 * `asked`: энэ ярианд хэрэглэгчийн өмнө асуусан асуултууд (сүүлийнх нь төгсгөлд). Аль хэдийн асуусныг дахин санал болгохгүй.
 * `shown`: сүүлийн хариунд харуулсан карт (газрын ангилал эсвэл бараа). Гадаад хэлний асуултыг browser дээр
 * ангилдаггүй тул үүгээр мэднэ.
 * Дараалал: ижил ангиллын өөр хувилбар (пицца, бууз), "ойрхон"/"үнэлгээ сайтай"-н асуугаагүй нь, холбоотой ангилал,
 * байршил засах.
 */
export function followUpChips(
  asked: string[],
  shown: Cat | null,
  tick: number,
  t: Messages,
  now = new Date(),
): string[] {
  const last = asked[asked.length - 1] ?? null;
  // Яаралтай асуултын дараа хоол, гоо сайхны санал гаргахгүй.
  if (last && isUrgent(last)) return urgentChips(last, t);
  const norm = (x: string) => (t === mn ? skeleton(x) : x.toLowerCase().trim());
  const askedSet = new Set(asked.map(norm));
  const fresh = (text: string) => !askedSet.has(norm(text));
  const sugFresh = (x: Sug) => fresh(t.suggest.pool[x.key]);
  const { pool, best, nearest, label } = t.suggest;
  const h = now.getHours();
  const fixLocation = `📍 ${pool.wrongLocation}`;
  const cat = t === mn ? (last && catOf(last)) || shown : shown;
  const take = (list: string[]) => [...new Set(list)].slice(0, 4);

  if (cat === "product") {
    const products = POOL.filter((x) => x.cat === "product" && sugFresh(x));
    const rotated = products.map((_, i) => products[(i + tick) % products.length]!);
    return take([`⭐ ${pool.reviewProduct}`, ...rotated.map((x) => chipOf(x, t))].filter((c) => fresh(chipText(c))));
  }
  if (!cat || cat === "place")
    return take([
      ...defaults(tick, now)
        .filter(sugFresh)
        .slice(0, 3)
        .map((x) => chipOf(x, t)),
      fixLocation,
    ]);

  const variants = POOL.filter((x) => x.cat === cat && inHours(x, h) && sugFresh(x));
  const rotated = variants.map((_, i) => variants[(i + tick) % variants.length]!);
  // Энэ ангиллаар аль хэдийн асуусан бол бот "ойрхон" эсвэл "үнэлгээ сайтай" жагсаалт өгсөн: тэр эрэмбийг дахин санал
  // болгохгүй ("Үдийн хоол хаана идэх вэ?" → "Танд хамгийн ойрхон хоолны газар", дараа нь "Хамгийн ойрхон ..." илүүц).
  const sameCat = t === mn ? asked.filter((a) => catOf(a) === cat) : [];
  const rated = (a: string) =>
    skeleton(a)
      .split(" ")
      .some((w) => /^(revi|unelgee|sain|top)/.test(w));
  const ranking = [
    ...(sameCat.some(rated) ? [] : [`⭐ ${best(label[cat])}`]),
    ...(sameCat.some((a) => !rated(a)) ? [] : [`${emojiOf(cat)} ${nearest(label[cat])}`]),
  ].filter((c) => fresh(chipText(c)));
  // Холбоотой ангилал: цагт тохирох жишээ, байхгүй бол "Хамгийн ойрхон <ангилал>".
  const related = (RELATED[cat] ?? [])
    .map((c) => {
      const x = POOL.find((y) => y.cat === c && inHours(y, h) && sugFresh(y));
      return x ? chipOf(x, t) : `${emojiOf(c)} ${nearest(label[c])}`;
    })
    .filter((c) => fresh(chipText(c)));
  // Нэг хувилбар, эрэмбэ ("ойрхон"/"үнэлгээ сайтай"), холбоотой ангилал; дутвал үлдсэнээр нөхнө.
  const first = [rotated[0] && chipOf(rotated[0], t), ranking[0], related[0]];
  const rest = [...rotated.slice(1).map((x) => chipOf(x, t)), ...ranking.slice(1), ...related.slice(1)];
  // Ижил текст (жишээ нь "Үнэлгээ сайтай хоолны газар" = topFood) давхардахгүй.
  const seen = new Set<string>();
  const unique = [...first, ...rest].filter((c): c is string => {
    if (!c) return false;
    const k = norm(chipText(c));
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  return take([...unique.slice(0, 3), fixLocation]);
}
