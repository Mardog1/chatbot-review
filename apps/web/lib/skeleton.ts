// api-ийн `lexicon/normalize.ts`-ийн хуулбар; ижил эсэхийг apps/api/test/shared-rules.test.ts шалгана.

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
