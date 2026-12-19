// Өөр эх сурвалжийн (OSM, Overture) нэг газрыг танихад: нэр төстэй, ойрхон байх (decision 0013).
// Жишээ: OSM "Хаан банк" ба Overture "Khan Bank" 40 м зайтай → нэг газар.
import { CATEGORY_WORDS_FLAT } from "../../lexicon/intents.js";
import { skeleton } from "../../lexicon/normalize.js";

/** Нэр харьцуулахад хамаагүй үгс: хуулийн хэлбэр, улс/хотын нэр, "салбар". */
const NOISE = new Set(["hhk", "llc", "ltd", "hk", "tuts", "mongolia", "mongol", "ulaanbaatar", "ub", "salbar", "branch", "the", "and", "ba"]);

/** "Khan" / "Хаан" хоёр skeleton-оор "han" / "haan" болдог: давхар эгшгийг нэг болгож харьцуулна. */
const squash = (w: string) => w.replace(/([aeiou])\1+/g, "$1").replace(/kh/g, "h");

/** "Кафе", "Дэлгүүр" мэт ерөнхий үг: ганцаараа өөр газрын нэрийн эхлэлтэй тааруулахгүй. */
const GENERIC = [...CATEGORY_WORDS_FLAT.filter((k) => !k.includes(" ")), "teatr", "theat", "center", "centre", "tuv", "tov", "zaal", "store", "kitchen", "lounge", "pub"].map(squash);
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

/** Хоёр нэр нэг газрыг заах эсэх. Ерөнхий үг ("кафе", "дэлгүүр") ганцаараа тохирохгүй. */
export function sameName(a: string, b: string): boolean {
  const ta = nameTokens(a);
  const tb = nameTokens(b);
  if (!ta.length || !tb.length) return false;
  const ja = ta.join("");
  const jb = tb.join("");
  if (ja === jb) return true;
  // Нэг нь нөгөөгийнхөө эхэнд бүтнээрээ орсон ("Nomin" ба "Nomin supermarket"), 4+ тэмдэгт.
  const [short, long, shortTokens] = ja.length <= jb.length ? [ja, jb, ta] : [jb, ja, tb];
  if (short.length >= 3 && long.startsWith(short) && shortTokens.some((w) => !isGeneric(w))) return true;
  // Ерөнхий үгсийг хассан үлдэгдэл ижил ("Тэнгис кино театр" ба "Tengis Cinema").
  const core = (t: string[]) => t.filter((w) => !isGeneric(w)).join("");
  const ca = core(ta);
  if (ca.length >= 4 && ca === core(tb)) return true;
  // Үсгийн алдаа, бичлэгийн зөрүү: ерөнхий үгийг ("банк") хасаад харьцуулна, эс бөгөөс "Хаан банк", "Голомт банк" төстэй гарна.
  return ca.length >= 4 && dice(ca, core(tb)) >= 0.8;
}

/** Хоёр цэгийн зай (метр). */
export function distanceM(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const r = Math.PI / 180;
  const a = Math.sin(((lat2 - lat1) * r) / 2) ** 2 + Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin(((lng2 - lng1) * r) / 2) ** 2;
  return 6371000 * 2 * Math.asin(Math.sqrt(a));
}

/** Нэгтгэх зай: 150 м (OSM барилгын төв ба Overture цэг хоорондоо ихэвчлэн 10-80 м зөрдөг). */
export const MERGE_RADIUS_M = 150;
