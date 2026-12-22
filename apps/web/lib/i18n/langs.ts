// Дэмждэг хэлүүд (decision 0023). api талын хуулбар: apps/api/src/i18n/lang.ts (shared-rules.test.ts шалгана).
export const LANGS = ["mn", "en", "ja", "zh", "ko"] as const;
export type Lang = (typeof LANGS)[number];

/** `native`: сонгогчид өөрийнх нь хэлээр; `code`: нарийн зайд; `locale`: цаг, огнооны хэлбэрт. */
export const LANG_META: Record<Lang, { native: string; code: string; locale: string }> = {
  mn: { native: "Монгол", code: "MN", locale: "mn-MN" },
  en: { native: "English", code: "EN", locale: "en-GB" },
  ja: { native: "日本語", code: "JA", locale: "ja-JP" },
  zh: { native: "中文", code: "ZH", locale: "zh-CN" },
  ko: { native: "한국어", code: "KO", locale: "ko-KR" },
};

export const LANG_COOKIE = "lang";
export const isLang = (v: unknown): v is Lang => (LANGS as readonly unknown[]).includes(v);

/**
 * Анхны хэл: сонгосон бол cookie, эс бөгөөс browser-ийн эхний хэл япон/хятад/солонгос бол тэр, бусад үед монгол.
 * Англи browser-ийг англи болгохгүй: Монголд утас, компьютерээ англиар ашигладаг хүн олон.
 */
export function initialLang(cookie: string | undefined, acceptLanguage: string | null): Lang {
  if (isLang(cookie)) return cookie;
  const first = acceptLanguage?.split(",")[0]?.trim().slice(0, 2).toLowerCase();
  return first === "ja" || first === "zh" || first === "ko" ? first : "mn";
}
