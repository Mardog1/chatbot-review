// Өөр эх сурвалжийн (OSM, Overture) нэг газрыг танихад: нэр төстэй, ойрхон байх (decision 0013).
// Жишээ: OSM "Хаан банк" ба Overture "Khan Bank" 40 м зайтай → нэг газар.
import { distanceM as geoDistanceM } from "../../geo.js";
import { CATEGORY_WORDS_FLAT } from "../../lexicon/intents.js";
import { skeleton } from "../../lexicon/normalize.js";

/** Нэр харьцуулахад хамаагүй үгс: хуулийн хэлбэр, улс/хотын нэр, "салбар". "Түц"-ийг хасахгүй: "Урт цагаан түц" ба "Урт цагаан худалдааны төв" өөр газар. */
const NOISE = new Set([
  "hhk",
  "llc",
  "ltd",
  "hk",
  "mongolia",
  "mongol",
  "ulaanbaatar",
  "ub",
  "salbar",
  "branch",
  "the",
  "and",
  "ba",
]);

const ROMAN: Record<string, string> = { ii: "2", iii: "3", iv: "4" };
/**
 * Үгийг харьцуулах хэлбэрт: "Khan" / "Хаан" (skeleton "han" / "haan") ижил болохоор давхар эгшгийг нэг болгоно;
 * латинаар ө/у/ү-г янз бүрээр бичдэг ("Өргөө", "Urgoo", "Urguu") тул u-г o болгоно; ром тоо II → 2.
 */
const squash = (w: string) =>
  ROMAN[w] ??
  w
    .replace(/kh/g, "h")
    .replace(/u/g, "o")
    .replace(/([aeiou])\1+/g, "$1");

/** "Кафе", "Дэлгүүр" мэт ерөнхий үг: ганцаараа өөр газрын нэрийн эхлэлтэй тааруулахгүй. */
const GENERIC = [
  ...CATEGORY_WORDS_FLAT.filter((k) => !k.includes(" ")),
  "teatr",
  "theat",
  "center",
  "centre",
  "tuv",
  "tov",
  "zaal",
  "store",
  "kitchen",
  "lounge",
  "pub",
  "restaurant",
  "cuisine",
  "shopping",
  "mall",
  "entertainment",
].map(squash);
// Богино түлхүүр ("goo" → "go") үгийн эхлэлээр биш, бүтэн үгээр л тохирно ("golomt" ерөнхий үг биш).
const isGeneric = (w: string) => GENERIC.some((g) => w === g || (g.length >= 4 && w.startsWith(g)));

export function nameTokens(name: string): string[] {
  return skeleton(name)
    .split(" ")
    .map(squash)
    .filter((w) => w && !NOISE.has(w));
}

/** Тэмдэгтийн 2-gram Dice (0..1). */
function dice(a: string, b: string): number {
  if (a === b) return 1;
  if (a.length < 2 || b.length < 2) return 0;
  const grams = (s: string) => {
    const m = new Map<string, number>();
    for (let i = 0; i < s.length - 1; i++) m.set(s.slice(i, i + 2), (m.get(s.slice(i, i + 2)) ?? 0) + 1);
    return m;
  };
  const ga = grams(a);
  const gb = grams(b);
  let inter = 0;
  for (const [g, n] of ga) inter += Math.min(n, gb.get(g) ?? 0);
  return (2 * inter) / (a.length - 1 + b.length - 1);
}

/**
 * Нэрийн тохирлын хүч:
 * - exact: ерөнхий бус бүх үг ижил ("Хаан банк" / "Khan Bank").
 * - strong: богино нэрийн бүх үг урт нэрийн эхэнд бүтэн үгээрээ ("KFC" / "KFC Сансар"), ерөнхий үгийг хассан үлдэгдэл
 *   ижил ("Тэнгис кино театр" / "Tengis Cinema"), эсвэл үсгийн бага зөрүү (Dice ≥ 0.85, урт нь ойролцоо).
 * - weak: бичлэгийн зөрүү ("Ариг Рамён" / "Ариг рамэн", "Cafe de L0lita" / "Cafe de Lolita"), Dice ≥ 0.7.
 * Үгийн эхлэлээр ("Гэрэл" / "Гэрэлт Эрин", "Bud" / "Budweiser") тааруулахгүй: PC дээрх шалгалтад буруу нийлсэн (INCIDENTS 2026-12-19).
 */
export type NameMatch = "exact" | "strong" | "weak" | null;

export function nameMatch(a: string, b: string): NameMatch {
  const ta = nameTokens(a);
  const tb = nameTokens(b);
  if (!ta.length || !tb.length) return null;
  if (ta.join("") === tb.join("")) return "exact";
  // Салбарын дугаар зөрвөл өөр газар ("Өргөө 2" / "Өргөө 3"); нэгд нь л дугаартай бол ("Өргөө" / "Өргөө 2") болно.
  const nums = (t: string[]) => t.filter((w) => /\d/.test(w)).join(",");
  if (nums(ta) && nums(tb) && nums(ta) !== nums(tb)) return null;
  const [st, lt] = ta.join("").length <= tb.join("").length ? [ta, tb] : [tb, ta];
  if (st.length < lt.length && st.every((w, i) => lt[i] === w) && st.some((w) => !isGeneric(w) && w.length >= 3))
    return "strong";
  const core = (t: string[]) => t.filter((w) => !isGeneric(w)).join("");
  const ca = core(ta);
  const cb = core(tb);
  if (ca.length < 4 || cb.length < 4) return null;
  if (ca === cb) return "strong";
  const d = dice(ca, cb);
  if (d >= 0.85 && Math.abs(ca.length - cb.length) <= 3) return "strong";
  // Нэг нь нөгөөгөө агуулсан бол ("OVS Naran" / "Naran mall") өөр газар: худалдааны төв доторх дэлгүүр гэх мэт.
  if (ca.includes(cb) || cb.includes(ca)) return null;
  return d >= 0.7 ? "weak" : null;
}

/** Хоёр нэр нэг газрыг заах эсэх (weak-ийг оруулалгүй). */
export const sameName = (a: string, b: string) => {
  const m = nameMatch(a, b);
  return m === "exact" || m === "strong";
};

/**
 * Өөр эх сурвалжийн хоёр бичлэгийг нэгтгэх эсэх: нэр, ангилал, зай хамтдаа.
 * Ангилал зөрвөл ("Тэнгис түц" дэлгүүр / "Тэнгис кино театр") нэр бүтэн ижил үед л нэгтгэнэ
 * (зөв жишээ: "Cinema Next" OSM-д дэлгүүр, Overture-д кино театр).
 */
export function shouldMerge(
  a: { name: string; category: string },
  b: { name: string; category: string },
  dist: number,
): boolean {
  if (dist > MERGE_RADIUS_M) return false;
  const m = nameMatch(a.name, b.name);
  if (!m) return false;
  if (!compatibleCategory(a.category, b.category)) return m === "exact";
  if (m === "weak") return a.category === b.category && dist <= 60;
  return true;
}

/** Хоёр цэгийн зай (метр). */
export const distanceM = (lat1: number, lng1: number, lat2: number, lng2: number) =>
  geoDistanceM({ lat: lat1, lng: lng1 }, { lat: lat2, lng: lng2 });

/** Нэгтгэх зай: 150 м (OSM барилгын төв ба Overture цэг хоорондоо ихэвчлэн 10-80 м зөрдөг). */
export const MERGE_RADIUS_M = 150;
/** Нэг брэндийн салбар: брэндийн сайтын координат OSM-ээс илүү зөрдөг тул илүү өргөн хүрээнд хайна (decision 0018). */
export const BRAND_MERGE_RADIUS_M = 300;

/**
 * Нэгтгэж болох ангиллууд. Ангилал зөрвөл нэр төстэй ч өөр газар ("Тэнгис түц" ба "Тэнгис кино театр",
 * "ХААН Банк Жаргалант салбар" ба "Jargalant salon"; PC дээрх шалгалт 2026-12-19, INCIDENTS).
 * Эх сурвалжууд хоол/кофе/баарыг, эмнэлэг/эмийн санг, фитнесс/саун-спаг өөр өөрөөр ангилдаг тул эдгээр нь хоорондоо болно.
 */
const COMPATIBLE: string[][] = [
  ["food", "cafe", "bar", "karaoke"],
  ["bar", "karaoke", "game", "leisure"],
  ["gym", "leisure"],
  ["health", "pharmacy"],
  ["gym", "beauty"],
  ["auto", "service"],
];
export function compatibleCategory(a: string, b: string): boolean {
  return a === b || COMPATIBLE.some((g) => g.includes(a) && g.includes(b));
}

/** Утасны дугаарын 8 орон (харьцуулахад). */
const phoneDigits = (p: string | null | undefined) => {
  const d = (p ?? "").replace(/\D/g, "").replace(/^976(?=\d{8}$)/, "");
  return d.length === 8 ? d : null;
};
/** Вэбийн домэйн (www-гүй). */
const host = (u: string | null | undefined) => {
  try {
    return u ? new URL(u).hostname.replace(/^www\./, "").toLowerCase() : null;
  } catch {
    return null;
  }
};

export interface MatchInput {
  name: string;
  category: string;
  kind?: string | null;
  phone?: string | null;
  website?: string | null;
}

/**
 * Давхардлын оноо (0..100) ба шалтгаан (decision 0018). shouldMerge-ээс гадуурх, эргэлзээтэй хосыг
 * шалгах дараалалд (places.merge_candidates) оруулахад ашиглана: нэр, зай, утас, вэб, ангиллыг хамтад нь.
 * Сүлжээний 50+ салбар нэг утас/вэбтэй байдаг тул утас/вэб ганцаараа хангалтгүй: нэр ямар нэг хэмжээгээр таарах ёстой.
 */
export function matchScore(a: MatchInput, b: MatchInput, dist: number): { score: number; reasons: string[] } {
  const reasons: string[] = [];
  let score = 0;
  const m = nameMatch(a.name, b.name);
  if (m === "exact") score += 60;
  else if (m === "strong") score += 45;
  else if (m === "weak") score += 25;
  if (m) reasons.push(`нэр:${m}`);
  if (dist <= 30) score += 20;
  else if (dist <= 80) score += 10;
  reasons.push(`зай:${Math.round(dist)}м`);
  const pa = phoneDigits(a.phone);
  if (pa && pa === phoneDigits(b.phone)) {
    score += m ? 25 : 10;
    reasons.push("утас ижил");
  }
  const ha = host(a.website);
  if (ha && ha === host(b.website)) {
    score += m ? 15 : 5;
    reasons.push("вэб ижил");
  }
  if (!compatibleCategory(a.category, b.category)) {
    score -= 30;
    reasons.push("ангилал зөрүүтэй");
  }
  // ATM ба салбар нэг байранд байдаг ч өөр зүйл.
  if ((a.kind === "atm") !== (b.kind === "atm") && (a.kind || b.kind)) score -= 40;
  return { score: Math.max(0, Math.min(100, score)), reasons };
}

/** Энэ онооноос дээш, гэхдээ автоматаар нэгтгээгүй хос → эзэмшигч шалгана. */
export const REVIEW_SCORE = 40;

/**
 * Сүлжээний салбар (брэндийн сайтаас) OSM/Overture-ийн газартай таарах эсэх: нэр нь "ХХБ Баянцээл салбар",
 * OSM-д "Худалдаа хөгжлийн банк" эсвэл "TDB" гэх мэт. Брэндийн нэрийн хувилбарын аль нэгээр эхэлбэл таарна.
 */
export function brandNameMatch(candidate: string, aliases: string[]): boolean {
  const ct = nameTokens(candidate);
  // Монгол нөхцөл ("Төрийн банкны", "ХХБ-ны") ба нэрийн дунд бичсэн брэнд ("Сансар ХХБ") ч таарна. Үгийн эхлэл таарч,
  // дутуу хэсэг нь 3 үсгээс ихгүй бол нөхцөл гэж үзнэ ("Хасбаатар" шиг өөр үг таарахгүй).
  const same = (c: string | undefined, a: string) =>
    !!c && (c === a || (a.length >= 3 && c.startsWith(a) && c.length - a.length <= 3));
  return aliases.some((alias) => {
    const at = nameTokens(alias);
    if (!at.length) return false;
    for (let i = 0; i + at.length <= ct.length; i++) if (at.every((w, j) => same(ct[i + j], w))) return true;
    return false;
  });
}
