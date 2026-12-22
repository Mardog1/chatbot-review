import { foreignEmergency } from "./emergency-foreign.js";
import { skeleton } from "./normalize.js";

// Яаралтай тусламжийн intent (эзэмшигч 2026-12-21: "bi tsus aldaad baina haana" гэхэд хамаагүй санал гарч байсан).
// Skeleton (латин) хэлбэрээр. Монгол үг олон хувилгаантай (алдсан/алдаад/алдчихлаа), тиймээс үгийн эхлэлээр (stem) таарна.
// Нэг үг дангаараа олон утгатай бол (цус, амьсгал, яаралтай, осол, гал) хажууд нь хоёр дахь үг шаардана:
// "цусны шинжилгээ", "амьсгалын дасгал", "утас засвар яаралтай", "осолгүй жолоодлого", "гал тогоо" яаралтай биш.
// Үгийн жагсаалт бүх өгүүлбэрийг танихгүй: шинэ тохиолдол олдвол энд нэмж, e2e/tests/suggest-emergency.spec.ts-д нэмнэ.
// Web талын хуулбар: apps/web/lib/emergency.ts (хоёуланг нь хамт шинэчил).
//
// Утасны дугаар (crc.gov.mn, 2026-12-21 шалгасан): 101 гал, 102 цагдаа, 103 түргэн тусламж, 105 онцгой байдал.
// 1800-2000 сэтгэцийн эрүүл мэндийн утас, 24 цаг, үнэгүй (findahelpline.com/countries/mn, 2026-12-21).

export type EmergencyKind = "medical" | "fire" | "crisis";

/** stem: аль нэг үг эдгээрээр эхэлбэл ("=" урд нь бол яг тэр үг); with: бас өөр үг эдгээрээр эхлэх ёстой; unless: эдгээр үг байвал үгүй. */
type Rule = { kind: EmergencyKind; stem: string[]; with?: string[]; unless?: string[] };

export const EMERGENCY_RULES: Rule[] = [
  // Амиа хорлох бодол: эмнэлгийн жагсаалт биш, дэмжих хариу ба 1800-2000.
  { kind: "crisis", stem: ["amia", "amiaa"], with: ["horl", "egt", "tasl"] },
  { kind: "crisis", stem: ["uhmeer", "uhmeer"] },
  { kind: "crisis", stem: ["uhehiig", "uhehees"], with: ["hus", "bod"] },
  { kind: "crisis", stem: ["ooriigoo", "uuriiguu"], with: ["=al", "almaar", "alah", "horl", "gemtee"] },
  {
    kind: "crisis",
    stem: ["amidrah", "amdrah"],
    with: ["huselgui", "husehgui", "utgagui", "duragui", "zalh", "utga", "hereggui"],
  },
  { kind: "crisis", stem: ["uhsen"], with: ["=deer", "dee"] },
  { kind: "crisis", stem: ["suicide"] },

  { kind: "fire", stem: ["=gal"], with: ["garch", "garsan", "garaad", "avaa", "avlaa", "tulj", "shataj"] },
  {
    kind: "fire",
    stem: ["shataj", "shatch", "shataad"],
    with: ["=ger", "geriin", "bair", "mashin", "oroo"],
    unless: ["hool", "tsai", "=nar"],
  },

  { kind: "medical", stem: ["tsus"], with: ["ald", "gar", "zogs", "togt", "tsuts", "ursa", "ursch", "harv", "gooj"] },
  {
    kind: "medical",
    stem: ["hutgaluul", "hutgalagd", "ugaart", "tasarch", "tasarsan"],
    unless: ["utas", "internet", "tsahilgaan", "holboo", "gerel"],
  },
  {
    kind: "medical",
    stem: ["uhchih", "uhchl", "uhsen baina"],
    with: ["hun", "tusla", "aav", "eej", "huuhed", "emee", "ovoo"],
  },
  { kind: "medical", stem: ["usand", "tsonhoor", "davhraas"], with: ["unach", "unasan", "unaad", "jivj"] },
  { kind: "medical", stem: ["amsgalahaa", "amisgalahaa"], with: ["boli", "bolch", "zogs"] },
  { kind: "medical", stem: ["hooloi"], with: ["havd", "boogd"] },
  { kind: "medical", stem: ["uhaan"], with: ["ald", "bal", "orohg"] },
  { kind: "medical", stem: ["uhaangui"] },
  {
    kind: "medical",
    stem: ["unaad", "unasan", "unachih", "unachl"],
    with: ["bosohg", "boshg", "hodolg", "medeegui", "uhaan", "tolgoi"],
  },
  {
    kind: "medical",
    stem: ["amsgal", "amisgal", "amsgaa", "amisgaa"],
    with: ["chadahg", "chadku", "chadkui", "davch", "boogd", "zogs", "hetsuu", "avahg", "avch"],
  },
  { kind: "medical", stem: ["amsgalahgui", "amisgalahgui", "amsgalkgui", "amisgalkgui", "amsgalhgui", "amisgalhgui"] },
  { kind: "medical", stem: ["hordson", "hordch", "hordood", "hordloo", "hordj"] },
  { kind: "medical", stem: ["hordlog"], with: ["avs", "avch", "bols", "bolch", "bolj", "huuhed"] },
  { kind: "medical", stem: ["hetruul"], with: ["=em", "emee", "uuch", "uusan", "uugaad", "uuj"] },
  {
    kind: "medical",
    stem: ["zalgich", "zalgisan", "zalgiad", "zalgilaa"],
    with: ["huuhed", "yum", "zoos", "batar", "=em", "toglo", "hool", "yas"],
  },
  { kind: "medical", stem: ["tulegd"] },
  {
    kind: "medical",
    stem: ["hugarsan", "hugarch", "hugaraad", "hugarlaa", "hugalsan", "hugalch", "hugalaad", "hugarh"],
    unless: ["utas", "delgets", "zasvar", "shil", "tsonh", "teleph"],
  },
  {
    kind: "medical",
    stem: ["hagalch", "hagalsan", "hagaraad", "hagarch", "hagarsan"],
    with: ["tolgoi", "gavl", "yas", "magnai"],
  },
  {
    kind: "medical",
    stem: ["tatalt", "tatchl", "tatj", "tataad", "tatch"],
    with: ["og", "ug", "una", "haluur", "huuhed", "ohin"],
    unless: ["mongo", "dans", "zeel", "app", "file", "fail"],
  },
  { kind: "medical", stem: ["tataj"], with: ["una"] },
  { kind: "medical", stem: ["tseej", "zurh"], with: ["hatga", "ovd", "uvd", "darag", "zogs", "shigd"] },
  { kind: "medical", stem: ["zurhnii"], with: ["shigd", "tsohilt zogs"] },
  { kind: "medical", stem: ["morgoch", "morguulch", "morgold", "morguulsen", "morgogd"] }, // мөргөчихлөө (мөргөл ≠)
  { kind: "medical", stem: ["tsahilgaan"], with: ["tsohi", "tsohiul", "tsohigd"] },
  { kind: "medical", stem: ["hazuul", "hazagd"], with: ["nohoi", "mogoi", "amitan", "huuhed", "muur", "chono"] },
  { kind: "medical", stem: ["jivj", "jivsen", "jivch", "jiveed"] }, // живж байна (живх ≠)
  { kind: "medical", stem: ["toroh", "torolt", "torch"], with: ["geed", "gej", "ehel", "ehle", "=us", "usni", "usaa"] },
  { kind: "medical", stem: ["osold", "osolt"] },
  { kind: "medical", stem: ["osol"], with: ["gar", "bol", "orl", "ors"] },
  { kind: "medical", stem: ["gemtsen", "gemtch", "gemtej", "gemteed"] }, // "гэмтлийн эмнэлэг хаана" бол энгийн газрын хайлт
  { kind: "medical", stem: ["turgen"], with: ["duud", "tuslamj"] },
  { kind: "medical", stem: ["ambulans", "ambulance", "emergency", "skor"] },
  {
    kind: "medical",
    stem: ["yaraltai", "yaaraltai", "yaarai"],
    with: ["emneleg", "emnelg", "emch", "tuslamj", "turgen", "ostoi", "aminii"],
  },
  { kind: "medical", stem: ["=ami"], with: ["aysh", "ayuul"] }, // амь насанд аюултай
];

const match = (w: string, k: string) => (k.startsWith("=") ? w === k.slice(1) : w.startsWith(k));

/** "103" дангаараа эсвэл "103 руу залгах" — харин "103-р сургууль" (103 r) биш. */
function saysNumber(ws: string[], n: string): boolean {
  return ws.some((w, i) => w === n && !["r", "dugaar", "dugeer", "toot"].includes(ws[i + 1] ?? ""));
}

export function emergencyKind(text: string): EmergencyKind | null {
  const ws = skeleton(text).split(" ").filter(Boolean);
  const joined = ws.join(" ");
  for (const r of EMERGENCY_RULES) {
    const hit = ws.findIndex((w) => r.stem.some((k) => match(w, k)));
    if (hit < 0) continue;
    if (r.unless && ws.some((w) => r.unless!.some((k) => match(w, k)))) continue;
    if (!r.with) return r.kind;
    if (r.with.some((k) => (k.includes(" ") ? joined.includes(k) : ws.some((w, i) => i !== hit && match(w, k)))))
      return r.kind;
  }
  if (saysNumber(ws, "103")) return "medical";
  if (saysNumber(ws, "101")) return "fire";
  return foreignEmergency(text);
}

export function isEmergency(text: string): boolean {
  return emergencyKind(text) !== null;
}

export const EMERGENCY_NUMBER = "103";
export const FIRE_NUMBER = "101";
export const CRISIS_NUMBER = "1800-2000";

/** Яаралтай үед "ойрхон эмнэлэг"-ээс хасах: шүд, гоо сайхан, нүд, арьс, сувилал, өрхийн эмнэлэг, буруу ангилсан ресторан г.м. */
export const NOT_ER_PLACE =
  /шүд|dent|стомат|гоо сайх|beauty|cosmet|косметик|лазер|laser|spa|спа|арьс|skin|массаж|massage|нүүр|salon|салон|aesthetic|эстетик|plastic|пластик|hair|үс |нүд|eye|optic|оптик|сувилал|sanator|рашаан|apitherap|зөгий|ресторан|restaurant|кафе|cafe|korean|өэмт|өрхийн|family|аптек|pharm|эмийн сан|лаборатор|оношил|diagnos|сэргээн засах|rehab|хавдр|сэтгэц|уламжлалт|эрэгтэй|эмэгтэйчүүд|women|men's/i;

/**
 * Яаралтай тусламж (24 цаг) үзүүлдэг томоохон эмнэлгийн нэрийн хэсэг. Эхлээд эднээс хамгийн ойрыг харуулна.
 * Нэрээр таарах тул эзэмшигч PC-ийн бааз дээр таарсан жагсаалтыг гараар шалгана (CHANGELOG 2026-12-21).
 */
export const ER_HOSPITAL_NAMES = [
  "нэгдүгээр төв",
  "хоёрдугаар төв",
  "гуравдугаар төв",
  "шастин",
  "гэмтэл согог",
  "эх хүүхдийн",
  "хүүхдийн эрүүл мэнд",
  "нэгдсэн эмнэлэг",
  "интермед",
  "intermed",
  "гранд мед",
  "grand med",
  "grandmed",
  "сонгдо",
  "songdo",
  "яаралтай тусламж",
  "цэргийн төв",
  "төмөр замын төв",
  "монгол-япон",
  "монгол япон",
];
