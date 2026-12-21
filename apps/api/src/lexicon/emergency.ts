import { skeleton } from "./normalize.js";

// Яаралтай тусламжийн intent (эзэмшигч 2026-12-21: "bi tsus aldaad baina haana" гэхэд хамаагүй санал гарч байсан).
// Skeleton (латин) хэлбэрээр, үгийн эхлэлээр таарна. Ийм асуултад эхлээд 103, дараа нь ойрхон эмнэлэг.
const WORDS = [
  "tsus", // цус алдах
  "gemt", // гэмтэл
  "osol", // осол
  "ambulans", "ambulance", "emergency", "turgen tuslamj", "yaraltai", "yaaraltai",
  "uhaan aldsan", "uhaangui", "uhaan aldah",
  "hordson", "hordlog",
  "tulegd", // түлэгдсэн
  "hugarsan", "hugarah",
  "amisgaa", "amisgal",
  "zurhnii shig", "zurh ovd",
  "tataj unasan", "tatalt",
  "103",
];

/** Яаралтай биш: цусны шинжилгээ, даралт хэмжүүлэх, цус өгөх. */
const NOT = ["shinjilg", "daralt", "donor", "tsus ogo", "tsus ugu", "tsus handiv"];

export const EMERGENCY_NUMBER = "103";

export function isEmergency(text: string): boolean {
  const s = skeleton(text);
  const ws = s.split(" ");
  if (NOT.some((k) => (k.includes(" ") ? s.includes(k) : ws.some((w) => w.startsWith(k))))) return false;
  return WORDS.some((k) => (k.includes(" ") ? s.includes(k) : ws.some((w) => w.startsWith(k))));
}
