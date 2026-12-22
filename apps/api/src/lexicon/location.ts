import { CATEGORY_WORDS_FLAT, RATING_WORDS } from "./intents.js";
import { skeleton } from "./normalize.js";

// Хэрэглэгч chat-д байршлаа бичсэн эсэхийг таних ("1-р хороололд байна", "har horind bn").
// Бүх үг skeleton (латин) хэлбэрээр. Шинэ үг нэмэхдээ энд нэмнэ.

/** Байршлын өгүүлбэрийн тэмдэг үгс. */
const MARKERS = [
  "baina",
  "bn",
  "bna",
  "baigaa",
  "bga",
  "bgaa",
  "bainaa",
  "orchim",
  "orchimd",
  "orchmoos",
  "orchmod",
  "deer",
  "der",
  "hajuu",
  "hajuud",
  "hajuugaar",
  "dotor",
  "oirolts",
  "oiroltsoo",
];
/** Байршлын нэрэнд хамаарахгүй үгс (хайлтаас хасна). */
const STOP = new Set([
  ...MARKERS,
  "bi",
  "odoo",
  "odo",
  "end",
  "ni",
  "n",
  "yag",
  "gej",
  "bol",
  "shuu",
  "shde",
  "sh",
  "l",
  "ym",
  "yum",
  "ene",
  "ter",
  "nadad",
  "nada",
  "oir",
  "oirhon",
  "oirhn",
  "hamgiin",
  "near",
  "nearby",
  "gazar",
  "gazriin",
  "gazruud",
  "gazruudiig",
  "gazruudig",
  "gazrig",
  "im",
  "iim",
  "ok",
  "za",
  "tiim",
  "ugui",
  "havid",
  "havi",
  "garga",
  "gargaj",
  "gargaach",
  "haruul",
  "haruulaach",
]);
/** Асуулт: "Номин хаана байна?" бол байршлаа хэлээгүй, газар хайж байна. */
const QUESTION = [
  "haana",
  "hana",
  "hayana",
  "haachih",
  "ve",
  "be",
  "uu",
  "yu",
  "yumu",
  "yumuu",
  "yum",
  "yuu",
  "bolohuu",
  "boloh",
];
/** Газрын тухай асууж байгаа үйл үг ("Соёмбод гарч байгаа юу", "тэнд ажилладаг уу"): хэрэглэгчийн байршил биш. */
export const ABOUT_PLACE_VERBS = [
  "garj",
  "gardag",
  "garah",
  "tavigd",
  "uzuulj",
  "uzuuldeg",
  "ajillaj",
  "ajilladag",
  "zarj",
  "zardag",
  "bii",
  "bgaa yu",
  "baigaa yu",
];
for (const q of QUESTION) STOP.add(q);
const FIX_WORDS = ["bairshil", "bairshl", "bairlal", "location", "lokeishn", "lokeshn", "hayag"];

/** "1 r horoolol" → "1 horoolol" ("1-р", "1r", "1-р", "нэгдүгээр"-ийн тоон хэлбэр нэг болно). */
export function ordinals(s: string): string {
  return s.replace(/(\d+)\s*(?:r|dugaar|dugeer|dahi|dah|th|st|nd|rd)(?=\s|$)/g, "$1");
}

/** Газрын нэрийг харьцуулах түлхүүр: skeleton, тоон дугаар нэгтгэсэн, зайгүй. */
export function placeKey(name: string): string {
  return ordinals(skeleton(name)).replace(/\s/g, "");
}

/** Ганцаараа газрын нэр болохгүй ерөнхий үгс ("хороолол", "зах"): "97-р хороолол" олдоогүй бол "Хороо" гэдэг газар руу андуурахгүй. */
const GENERIC_STEMS = [
  "horoolol",
  "horoo",
  "zah",
  "buudal",
  "gudamj",
  "duureg",
  "hotho",
  "tuv",
  "delguur",
  "zam",
  "talbai",
  "baishin",
  "bair",
];
const isGeneric = (w: string) => GENERIC_STEMS.some((g) => w.startsWith(g));

const isIntentWord = (w: string) =>
  CATEGORY_WORDS_FLAT.some((k) => !k.includes(" ") && w.startsWith(k)) || RATING_WORDS.some((k) => w.startsWith(k));

/** "Байршил буруу байна", "би энд биш", "байршлаа солих" гэх мэт. */
export function wantsLocationFix(text: string): boolean {
  const s = skeleton(text);
  const ws = s.split(" ");
  const aboutLoc = ws.some((w) => FIX_WORDS.some((k) => w.startsWith(k)));
  if (aboutLoc && ws.some((w) => w.startsWith("buruu") || w.startsWith("soli") || w.startsWith("zas"))) return true;
  return /\b(end|tend) bish\b/.test(s);
}

export interface LocationPhrase {
  /** Нэр байж болох үгсийн дарааллууд (урт нь эхэндээ), placeKey хэлбэрээр, ямар үгсийг хамарсантай нь. */
  spans: { key: string; from: number; to: number }[];
  tokens: string[];
  /** "байна", "орчим", "дээр" гэх мэт тэмдэг үг байгаа эсэх. */
  marker: boolean;
  question: boolean;
  /** Сүүлийн нэр үг орон байрын тийн ялгалтай ("...д", "...т") эсэх: "олдсонгүй" гэж хэлэх эсэхэд ашиглана. */
  locative: boolean;
  /** Хэрэглэгчид харуулах хэлбэр (олдоогүй үед). */
  phrase: string;
}

export function parseLocationPhrase(text: string): LocationPhrase {
  const tokens = ordinals(skeleton(text)).split(" ").filter(Boolean);
  const marker = tokens.some((w) => MARKERS.includes(w));
  const question = tokens.some((w) => QUESTION.includes(w)) || text.includes("?");
  const keep = tokens.map((w) => !STOP.has(w));
  const spans: LocationPhrase["spans"] = [];
  const numbers = tokens.filter((w) => /^\d+$/.test(w));
  for (let len = Math.min(4, tokens.length); len >= 1; len--) {
    for (let i = 0; i + len <= tokens.length; i++) {
      const part = tokens.slice(i, i + len);
      if (!keep.slice(i, i + len).every(Boolean)) continue;
      if (part.every(isIntentWord)) continue; // "kofe" гэдэг нэртэй газар руу андуурахгүй
      if (part.every((w) => isGeneric(w) || /^\d+$/.test(w))) {
        if (!part.some((w) => /^\d+$/.test(w)) || part.length === 1) continue; // "хороололд", "11" ганцаараа
      }
      // Дугаартай бол ("11-р хороолол") дугааргүй хэсэг ("хороолол") өөр газар руу андуурна.
      if (numbers.length && !part.some((w) => numbers.includes(w)) && part.some(isGeneric)) continue;
      const key = part.join("");
      if (key.length < 3 && !/\d/.test(key)) continue;
      spans.push({ key, from: i, to: i + len });
    }
  }
  const named = tokens.filter((w, i) => keep[i] && !isIntentWord(w));
  const lastWord = named[named.length - 1] ?? "";
  const locative = marker && /(d|t)$/.test(lastWord);
  // Харуулах хэлбэр: эх текстээс тэмдэг үгсийг хасна (кирилл хэвээр).
  const phrase = text
    .split(/\s+/)
    .filter((w) => {
      const k = ordinals(skeleton(w));
      return k && !STOP.has(k) && !QUESTION.includes(k);
    })
    .join(" ")
    .replace(/[?!.,]+$/, "")
    .slice(0, 60);
  return { spans, tokens, marker, question, locative, phrase };
}

/**
 * Газрын нэр нь зөвхөн ангиллын/ерөнхий үгнээс бүрдсэн ("Зоогийн газрууд", "Кафе", "Хүнсний дэлгүүр") эсэх.
 * Ийм газар байршлын тэмдэг болохгүй: "ойр хавьд байгаа зоогийн газрууд" гэхэд тэр нэртэй газрыг байршил гэж андуурсан (INCIDENTS 2026-12-20).
 */
export function isGenericPlaceName(name: string): boolean {
  const ws = ordinals(skeleton(name)).split(" ").filter(Boolean);
  return (
    ws.length > 0 &&
    ws.every((w) => STOP.has(w) || isIntentWord(w) || isGeneric(w) || w.startsWith("gazr") || w === "gazar")
  );
}
