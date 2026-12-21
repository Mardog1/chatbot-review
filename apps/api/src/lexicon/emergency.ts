import { skeleton } from "./normalize.js";

// Яаралтай тусламжийн intent (эзэмшигч 2026-12-21: "bi tsus aldaad baina haana" гэхэд хамаагүй санал гарч байсан).
// Skeleton (латин) хэлбэрээр. Монгол үг олон хувилгаантай (алдсан/алдаад/алдчихлаа), тиймээс үгийн эхлэлээр (stem) таарна.
// Нэг үг дангаараа олон утгатай бол (цус, амьсгал, яаралтай, осол) хажууд нь хоёр дахь үг шаардана:
// "цусны шинжилгээ", "амьсгалын дасгал", "утас засвар яаралтай", "осолгүй жолоодлого" яаралтай биш.
// Web талын хуулбар: apps/web/lib/emergency.ts (хоёуланг нь хамт шинэчил).

type Rule = { stem: string[]; with?: string[] };

// stem: аль нэг үг эдгээрийн аль нэгээр эхэлбэл; with: бас өөр нэг үг эдгээрийн аль нэгээр эхлэх ёстой.
export const EMERGENCY_RULES: Rule[] = [
  { stem: ["tsus"], with: ["ald", "gar", "zogs", "tsuts", "ursa", "ursch"] }, // цус алдах/гарах/зогсохгүй
  { stem: ["uhaan"], with: ["ald", "bal", "orohg"] }, // ухаан алдах/балартах
  { stem: ["uhaangui"] },
  { stem: ["amsgal", "amisgal", "amisga"], with: ["chadahg", "chadku", "davch", "boogd", "zogs", "hetsuu", "avahg", "avch"] },
  { stem: ["hordson", "hordch", "hordood", "hordloo", "hordlog", "hordj"] },
  { stem: ["tulegd", "tulegdsen"] },
  { stem: ["hugarsan", "hugarch", "hugaraad", "hugarlaa", "hugalsan", "hugalch", "hugalaad", "hugarh"] },
  { stem: ["tatalt", "tatchl", "tatj"], with: ["og", "ug", "una", "unaa", "bain", "huuhed"] },
  { stem: ["tataj"], with: ["una"] },
  { stem: ["tseej", "zurh"], with: ["hatga", "ovd", "uvd", "darag", "zogs", "shigd"] },
  { stem: ["zurhnii"], with: ["shigd", "tsohilt zogs"] },
  { stem: ["morgoch", "morguulch", "morgold", "morguulsen", "morgogd"] }, // мөргөчихлөө (мөргөл ≠)
  { stem: ["osold", "osolt"] },
  { stem: ["osol"], with: ["gar", "bol", "orl", "ors"] },
  { stem: ["gemtsen", "gemtch", "gemtej", "gemteed"] }, // "гэмтлийн эмнэлэг хаана" бол энгийн газрын хайлт
  { stem: ["turgen"], with: ["duud", "tuslamj"] },
  { stem: ["ambulans", "ambulance", "emergency", "skor"] },
  { stem: ["yaraltai", "yaaraltai", "yaarai"], with: ["emneleg", "emnelg", "emch", "tuslamj", "turgen", "ostoi", "aminii"] },
  { stem: ["ami"], with: ["aysh", "ayuul"] }, // амь насанд аюултай
];

const WORD_PREFIX = (w: string, k: string) => w.startsWith(k);

/** "103" дангаараа эсвэл "103 руу залгах" — харин "103-р сургууль" (103 r) биш. */
function says103(ws: string[]): boolean {
  return ws.some((w, i) => w === "103" && !["r", "dugaar", "dugeer", "toot", "-r"].includes(ws[i + 1] ?? ""));
}

export function isEmergency(text: string): boolean {
  const ws = skeleton(text).split(" ").filter(Boolean);
  if (says103(ws)) return true;
  return EMERGENCY_RULES.some((r) => {
    const hit = ws.findIndex((w) => r.stem.some((k) => WORD_PREFIX(w, k)));
    if (hit < 0) return false;
    if (!r.with) return true;
    return r.with.some((k) => (k.includes(" ") ? ws.join(" ").includes(k) : ws.some((w, i) => i !== hit && WORD_PREFIX(w, k))));
  });
}

export const EMERGENCY_NUMBER = "103";

/** Яаралтай үед "ойрхон эмнэлэг"-ээс хасах: шүд, гоо сайхан, арьс, массаж г.м. */
export const NOT_ER_PLACE = /шүд|dent|стомат|гоо сайхан|beauty|cosmet|косметик|лазер|laser|spa|спа|арьс|skin|массаж|massage|нүүр|salon|салон|aesthetic|эстетик|hair|үс/i;
