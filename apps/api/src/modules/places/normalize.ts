// Өгөгдөл цэвэрлэх pipeline, 2-р алхам: эх сурвалж бүрийн талбарыг нэг стандарт руу (decision 0018).
// Эх сурвалж бүр өөр хэлбэртэй: "7000-8978, 7000-8979", "+97675111917", "ДАВАА-БААСАН 9:00-17:00, Бямба-Ням амарна",
// "Да-Ба 09:00-18:00$Бя-Ня 10:00-17:00", "Mo 09:00-21:00; Tu 09:00-21:00", "БЗД, 15-р хороолол" гэх мэт.

/**
 * Утас: эхний хүчинтэй 8 оронтой дугаарыг "XXXX XXXX" хэлбэрээр (газрын хуудасны tel: холбоос үүнийг ашигладаг).
 * 6 оронтой хуучин суурин утас (2000-аад оны) одоо ажиллахгүй тул хасна. "1800-1881" мэт лавлах утас 8 оронтой тул үлдэнэ.
 */
export function normalizePhone(input: string | null | undefined): string | null {
  if (!input) return null;
  for (const part of input.split(/[,;/|]|\s{2,}|\bба\b|\band\b/i)) {
    let d = part.replace(/\D/g, "");
    if (d.length === 11 && d.startsWith("976")) d = d.slice(3);
    if (d.length === 8) return `${d.slice(0, 4)} ${d.slice(4)}`;
  }
  return null;
}

const DAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"] as const;
type Day = (typeof DAYS)[number];

/** Гарагийн үг → OSM. Монгол бүтэн/товч ("Даваа", "Дав", "Да"), англи бүтэн/товч. */
const DAY_WORDS: Record<string, Day> = {};
const addDays = (day: Day, words: string[]) => {
  for (const w of words) DAY_WORDS[w] = day;
};
addDays("Mo", ["даваа", "дав", "да", "monday", "mon", "mo"]);
addDays("Tu", ["мягмар", "мяг", "мя", "tuesday", "tue", "tu"]);
addDays("We", ["лхагва", "лха", "лх", "wednesday", "wed", "we"]);
addDays("Th", ["пүрэв", "пүр", "пү", "thursday", "thu", "th"]);
addDays("Fr", ["баасан", "баа", "ба", "friday", "fri", "fr"]);
addDays("Sa", ["бямба", "бям", "бя", "saturday", "sat", "sa"]);
addDays("Su", ["ням", "ня", "sunday", "sun", "su"]);

const OFF = /^(амарна|амралт|амардаг|хаалттай|off|closed)$/;
const EVERY_DAY = /(өдөр\s*бүр|бүх\s*өдөр|daily|every\s*day|7\s*хоног\s*бүр)/;

const hhmm = (s: string) => {
  const [h, m] = s.replace(".", ":").split(":");
  return `${h!.padStart(2, "0")}:${m}`;
};

/**
 * Цагийн хуваарийг OSM opening_hours хэлбэрт ("Mo-Fr 09:00-17:00; Sa,Su off"). Ойлгохгүй бол null
 * (анхны текст place_sources.raw-д үлдэнэ). Гараггүй ганц цаг ("11.00-23.00") бүх өдөрт хамаарна.
 */
export function normalizeHours(input: string | null | undefined): string | null {
  if (!input) return null;
  const s = input.toLowerCase().replace(/\$/g, "; ").replace(/\s+/g, " ").trim();
  if (!s) return null;
  if (/24\s*\/\s*7|24\s*цаг|^00:00-24:00$/.test(s)) return "24/7";
  const tokens = s.match(/\d{1,2}[:.]\d{2}\s*[-–—~]\s*\d{1,2}[:.]\d{2}|[a-zа-яөүё]+|[-–—]/g) ?? [];
  const week = new Map<Day, string>();
  let pending: Day[] = [];
  let rangeFrom: Day | null = null;
  let sawDay = false;
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i]!;
    const day = DAY_WORDS[t];
    if (day) {
      sawDay = true;
      if (rangeFrom) {
        const a = DAYS.indexOf(rangeFrom);
        const n = ((DAYS.indexOf(day) - a + 7) % 7) + 1;
        for (let k = 0; k < n; k++) pending.push(DAYS[(a + k) % 7]!);
        rangeFrom = null;
      } else pending.push(day);
      continue;
    }
    if (/^[-–—]$/.test(t)) {
      // "Даваа - Баасан": өмнөх гараг мужийн эхлэл.
      if (pending.length) rangeFrom = pending.pop()!;
      continue;
    }
    const tm = t.match(/(\d{1,2}[:.]\d{2})\s*[-–—~]\s*(\d{1,2}[:.]\d{2})/);
    if (tm || OFF.test(t)) {
      // Хаах цаг "00:00" = шөнө дунд (OSM-д 24:00).
      const value = tm ? `${hhmm(tm[1]!)}-${hhmm(tm[2]!) === "00:00" ? "24:00" : hhmm(tm[2]!)}` : "off";
      const days = pending.length ? pending : sawDay ? [] : [...DAYS];
      for (const d of days) if (!week.has(d)) week.set(d, value);
      pending = [];
      rangeFrom = null;
    }
  }
  if (!week.size && EVERY_DAY.test(s)) return null;
  if (!week.size) return null;
  // Дараалсан ижил утгатай гарагийг мужлана: "Mo-Fr 09:00-17:00".
  const parts: string[] = [];
  const byValue = new Map<string, Day[]>();
  for (const d of DAYS) if (week.has(d)) byValue.set(week.get(d)!, [...(byValue.get(week.get(d)!) ?? []), d]);
  for (const [value, days] of byValue) {
    const runs: string[] = [];
    let start = 0;
    for (let k = 1; k <= days.length; k++) {
      const contiguous = k < days.length && DAYS.indexOf(days[k]!) === DAYS.indexOf(days[k - 1]!) + 1;
      if (!contiguous) {
        const run = days.slice(start, k);
        runs.push(run.length >= 3 ? `${run[0]}-${run[run.length - 1]}` : run.join(","));
        start = k;
      }
    }
    parts.push(`${runs.join(",")} ${value}`);
  }
  const out = parts.join("; ");
  return out === "Mo-Su 00:00-24:00" ? "24/7" : out;
}

/** Дүүргийн товчлол → бүтэн нэр (хаягийг хайхад, харуулахад ойлгомжтой). */
const DISTRICTS: Record<string, string> = {
  БЗД: "Баянзүрх дүүрэг",
  БГД: "Баянгол дүүрэг",
  СБД: "Сүхбаатар дүүрэг",
  ЧД: "Чингэлтэй дүүрэг",
  ХУД: "Хан-Уул дүүрэг",
  СХД: "Сонгинохайрхан дүүрэг",
  НД: "Налайх дүүрэг",
  БНД: "Багануур дүүрэг",
  БХД: "Багахангай дүүрэг",
};

/** Хаяг: илүү зай, мөр шилжилтийг цэвэрлэж, дүүргийн товчлолыг бүтэн нэр болгоно. Бүгд ТОМ үсгээр бол жижигсгэнэ. */
export function normalizeAddress(input: string | null | undefined): string | null {
  if (!input) return null;
  let s = input
    .replace(/""+/g, '"')
    .replace(/\s+/g, " ")
    .replace(/\s+([,.])/g, "$1")
    .replace(/^[,.\s]+|[,.\s]+$/g, "")
    .trim();
  if (s.length < 4) return null;
  const letters = s.replace(/[^A-Za-zА-ЯЁӨҮа-яёөү]/g, "");
  if (letters.length > 8 && letters === letters.toUpperCase()) {
    s = s.toLowerCase().replace(/(^|[.!?]\s+)(\p{L})/gu, (_m, p: string, c: string) => p + c.toUpperCase());
    // Товчлолууд жижигсчихсэн байж болно ("бзд") тул дахин томсгоно.
    s = s.replace(
      /(^|[^\p{L}])(бзд|бгд|сбд|чд|худ|схд|нд|бнд|бхд)(?=[^\p{L}]|$)/giu,
      (_m, p: string, d: string) => p + d.toUpperCase(),
    );
  }
  s = s.replace(
    /(^|[^\p{L}])(БЗД|БГД|СБД|ЧД|ХУД|СХД|НД|БНД|БХД)(?=[^\p{L}]|$)/gu,
    (_m, p: string, d: string) => p + DISTRICTS[d]!,
  );
  return s.slice(0, 300);
}

/** Facebook хуудасны холбоосыг нэг хэлбэрт ("https://www.facebook.com/<нэр эсвэл id>"); бусдыг хасна. */
export function normalizeFacebook(input: string | null | undefined): string | null {
  if (!input) return null;
  try {
    const url = new URL(input.trim());
    if (!/(^|\.)(facebook|fb)\.com$/i.test(url.hostname)) return null;
    const path = url.pathname.replace(/\/+$/, "");
    if (!path || path === "/" || /^\/(sharer|dialog|plugins|login)/.test(path)) return null;
    if (path === "/profile.php") {
      const id = url.searchParams.get("id");
      return id && /^\d+$/.test(id) ? `https://www.facebook.com/profile.php?id=${id}` : null;
    }
    return `https://www.facebook.com${path}`;
  } catch {
    return null;
  }
}

/** Улаанбаатарын хүрээ (апп одоогоор зөвхөн УБ). Хүрээнээс гадуурх координат муу мөр. */
export const UB_BOUNDS = { south: 47.75, west: 106.6, north: 48.05, east: 107.3 };
export const inUlaanbaatar = (lat: number, lng: number) =>
  Number.isFinite(lat) &&
  Number.isFinite(lng) &&
  lat > UB_BOUNDS.south &&
  lat < UB_BOUNDS.north &&
  lng > UB_BOUNDS.west &&
  lng < UB_BOUNDS.east;

/**
 * Овоорсон цэг: яг ижил координатад (5 орон) `limit`-ээс олон газар байвал байршил нь "хотын төв" гэх мэт таамаг.
 * Буцаах утга: хасах ёстой бичлэгүүдийн индекс.
 */
export function piledIndexes(points: { lat: number; lng: number }[], limit = 3): Set<number> {
  const groups = new Map<string, number[]>();
  points.forEach((p, i) => {
    const k = `${p.lat.toFixed(5)},${p.lng.toFixed(5)}`;
    groups.set(k, [...(groups.get(k) ?? []), i]);
  });
  const out = new Set<number>();
  for (const idx of groups.values()) if (idx.length > limit) for (const i of idx) out.add(i);
  return out;
}
