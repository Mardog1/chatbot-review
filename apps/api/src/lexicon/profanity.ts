import { words } from "./normalize.js";

// Жижиг, өргөтгөж болох жагсаалт (skeleton хэлбэрээр). Шинэ үг нэмэхдээ skeleton()-оор хөрвүүлж бичнэ.
// "exact" нь бүтэн үгтэй таарна, "prefix" нь үгийн эхлэлтэй таарна (хувилгаан хэлбэрүүдийг барина).
const EXACT = new Set(["hui", "huy", "suka", "suki", "bly", "blya", "yob", "pzd"]);
const PREFIX = [
  "pizd",
  "pezd",
  "blyat",
  "blyad",
  "novsh",
  "nowsh",
  "gichii",
  "gichi",
  "mudak",
  "eban",
  "yeban",
  "zaebal",
  "huil",
  "huev",
  "pidar",
  "pidr",
];

export function hasProfanity(text: string): boolean {
  return words(text).some((w) => EXACT.has(w) || PREFIX.some((p) => w.startsWith(p)));
}
