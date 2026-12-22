// Кирилл болон латинаар бичсэн монгол текстийг нэг "skeleton" (латин) хэлбэрт оруулна.
// Зорилго: хараалын шүүлтүүр, утгагүй текст, түгээмэл асуулт (intent)-ыг LLM-гүйгээр,
// token зарцуулахгүйгээр таних. Жишээ: "Шатахуун", "shatahuun", "SHATAHUUN" → "shatahuun".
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

export function skeleton(input: string): string {
  let s = input.toLowerCase().normalize("NFC");
  s = [...s].map((ch) => CYR[ch] ?? ch).join("");
  s = s
    .replace(/kh/g, "h")
    .replace(/x/g, "h")
    .replace(/w/g, "v")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/(.)\1{2,}/g, "$1$1") // "hoooool" → "hool"
    .replace(/\s+/g, " ")
    .trim();
  return s;
}

export function words(input: string): string[] {
  const s = skeleton(input);
  return s ? s.split(" ") : [];
}
