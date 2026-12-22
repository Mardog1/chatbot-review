// Дэмждэг хэлүүд (decision 0023). Web талын хуулбар: apps/web/lib/i18n/langs.ts (shared-rules.test.ts шалгана).
export const LANGS = ["mn", "en", "ja", "zh", "ko"] as const;
export type Lang = (typeof LANGS)[number];

const HANGUL = /[\u1100-\u11ff\u3130-\u318f\uac00-\ud7af]/;
const KANA = /[\u3040-\u30ff]/;
const HAN = /[\u3400-\u4dbf\u4e00-\u9fff]/;

/** Мессежийн бичгээс эргэлзээгүй танигдах хэл. Латин, кирилл нь олон утгатай (латинаар монгол, газрын нэр) тул null. */
function scriptLang(text: string): Lang | null {
  if (HANGUL.test(text)) return "ko";
  if (KANA.test(text)) return "ja";
  return HAN.test(text) ? "zh" : null;
}

/**
 * Хариулах хэл: солонгос, япон, хятадаар бичсэн бол тэр хэлээр, бусад үед сонгосон хэлээр.
 * Зөвхөн ханзтай богино мессеж ("薬局") япон хэл сонгосон хүнийх бол япон.
 */
export function replyLang(text: string, selected: Lang): Lang {
  const found = scriptLang(text);
  if (found === "zh" && selected === "ja") return "ja";
  return found ?? selected;
}
