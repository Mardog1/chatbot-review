// Overture Places-ийн бичлэгийг манай ангилалд буулгах, чанаргүйг шүүх дүрэм (decision 0013).
// Overture Places нь ихэнхдээ Meta (Facebook хуудас)-аас, мөн Microsoft, Foursquare, AllThePlaces-аас бүрддэг.

import { sameName } from "../modules/places/merge.js";
import type { Category } from "../modules/places/service.js";
import { BEAUTY_NAME, isKaraokeName, LEISURE_NAME, leisureKind, PC_GAME_NAME } from "./name-rules.js";

export interface OvertureRecord {
  id: string;
  name: string;
  basicCategory: string | null;
  hierarchy: string[];
  confidence: number;
  lat: number;
  lng: number;
  address: string | null;
  phone: string | null;
  website: string | null;
  /** Facebook хуудас (Overture socials; ихэнх газар Meta-гаас ирдэг). */
  facebook?: string | null;
  closed: boolean;
}

const MAP: Record<string, Category> = {
  restaurant: "food",
  casual_eatery: "food",
  fast_food_restaurant: "food",
  food_and_drink: "food",
  cafe: "cafe",
  coffee_shop: "cafe",
  non_alcoholic_beverage_venue: "cafe",
  smoothie_juice_bar: "cafe",
  bar: "bar",
  lounge: "bar",
  dance_club: "bar",
  brewery: "bar",
  alcoholic_beverage_venue: "bar",
  nightlife_venue: "bar",
  movie_theater: "cinema",
  gas_station: "fuel",
  pharmacy_and_drug_store: "pharmacy",
  personal_or_beauty_service: "beauty",
  personal_care_and_beauty_store: "beauty",
  wellness_service: "beauty",
  gym: "gym",
  sport_or_fitness_facility: "gym",
  fitness_studio: "gym",
  swimming_pool: "gym",
  skating_rink: "gym",
  hospital: "health",
  health_care: "health",
  dental_clinic: "health",
  diagnostics_imaging_or_lab_service: "health",
  reproductive_perinatal_and_womens_care: "health",
  surgery: "health",
  medical_service: "health",
  specialized_health_care: "health",
  outpatient_care_facility: "health",
  vision_or_eye_care_clinic: "health",
  behavioral_or_mental_health_clinic: "health",
  pediatric_clinic: "health",
  primary_care_or_general_clinic: "health",
  emergency_or_urgent_care_facility: "health",
  physical_medicine_and_rehabilitation: "health",
  specialized_medical_facility: "health",
  automotive_service: "auto",
  vehicle_service: "auto",
  vehicle_parts_store: "auto",
  bank_or_credit_union: "bank",
  atm: "bank",
  gaming_venue: "game",
  arcade: "leisure",
  amusement_park: "leisure",
  amusement_attraction: "leisure",
  playground: "leisure",
  golf_course: "leisure",
  recreational_trail_or_path: "leisure",
  laundry_service: "service",
  printing_service: "service",
  shipping_or_delivery_service: "service",
  technical_service: "service",
  animal_or_pet_service: "service",
};

/** Chat-ын дэд төрөл (SUBTYPES) OSM-ийн tag-аар ажилладаг тул ижил утгаа өгнө. */
const OSM_KIND: Record<string, string> = {
  dental_clinic: "dentist",
  laundry_service: "laundry",
  printing_service: "copyshop",
  swimming_pool: "swimming_pool",
  dance_club: "nightclub",
  gaming_venue: "internet_cafe",
  arcade: "amusement_arcade",
  recreational_trail_or_path: "hiking",
  electronics_store: "electronics",
  convenience_store: "convenience",
  food_and_beverage_store: "supermarket",
  superstore: "supermarket",
  warehouse_club_store: "supermarket",
  vehicle_parts_store: "car_parts",
  atm: "atm",
};

/** places.kind: OSM-той ижил утга, эсвэл Overture basic_category. */
export const overtureKind = (r: Pick<OvertureRecord, "name" | "basicCategory">): string | null =>
  isKaraokeName(r.name)
    ? "karaoke_box"
    : r.basicCategory === "gaming_venue" && !PC_GAME_NAME.test(r.name)
      ? (leisureKind(r.name) ?? "escape_game") // "Quest lab", "Onis Room"
      : (leisureKind(r.name) ?? (r.basicCategory ? (OSM_KIND[r.basicCategory] ?? r.basicCategory) : null));

/** Дэлгүүр: shopping/* (машины худалдаа, бөөний худалдаанаас бусад). */
const SHOP_EXCLUDE = new Set(["vehicle_dealer", "auto_dealer"]);

/** Хаяггүй онлайн дэлгүүр, хүргэлт: бодит очих газар биш. */
const ONLINE = /online|онлайн|onlain|onlayn|\bshop\s*\.?mn\b|\.mn\b|хүргэлт|delivery|захиалгаар/i;

/** Сургалтын газар: манай ангилалд одоохондоо байхгүй. */
const EDUCATION = /school|academy|сургууль|академи|сургалт|курс|\bedu|education|college|институт|ballet|балет|tutor/i;
/** "Coffee shop", "barber shop" нь дэлгүүр биш тул "shop" үгийг оруулаагүй. */
const STORE = /\bstore\b|дэлгүүр/i;
const NOT_STORE = /coffee|кофе|cafe|кафе|barber|beauty|auto|restaurant|ресторан/i;
/** "Өргөө амаржих газар"-ыг Overture кино театр гэж ангилсан (PC шалгалт 2026-12-19). */
const HEALTH_NAME = /амаржих|amarjih|төрөх|эмнэлэг|emneleg|hospital|clinic|клиник/i;
const VET_NAME = /мал эмнэлэг|малын|амьтан|амьтны|mal emneleg|\bvet|\bpet\b|animal|paws/i;
const NOT_BRANCH = /asian development bank|world bank|^bank of mongolia|монголбанк|tower|group|fintech|holding/i;
/** Зөвхөн "X Цамхаг", "X Tower" гэсэн 2 үгтэй нэр (барилга). "Blue Sky Tower" доторх баар, "... ХХК" нэртэй кафе хэвээр. */
const OFFICE = /^\S+\s+(цамхаг|tower|оффис|office)$/i;
const FOOD_WORD = /кафе|cafe|coffee|кофе|restaurant|ресторан|\bbar\b|lounge|pub|паб|grill|pizza|хоол|food/i;
/** Эмнэлгийн лаборатори эмнэлэг хэвээр; шүдний техникийн лаборатори, аялал, даатгал эмнэлэг биш. */
const NOT_CLINIC = /dental lab|шүдний техник|аялал|travel|tour|insurance|даатгал/i;
const OPTICAL = /optic|оптик|нүдний шил/i;
const NOT_CINEMA = /mall|production|uildver|үйлдвэр|studio|студи/i;
const LAUNDRY = /laundry|хими цэвэрлэгээ|угаалгын газар/i;

/** Нэрээр нь зугаа цэнгэл гэж үзэж болох Overture ангиллууд (спорт, урлаг, цэцэрлэгт хүрээлэн). */
const LEISURE_SOURCES = new Set([
  "sport_or_fitness_facility",
  "sport_league",
  "sport_court",
  "stadium_arena",
  "sports_and_recreation",
  "sport_or_recreation_club",
  "arts_and_entertainment",
  "park",
  "gaming_venue",
  "bar",
  "lounge",
  "nightlife_venue",
]);

export function overtureCategory(r: Pick<OvertureRecord, "name" | "basicCategory" | "hierarchy">): Category | null {
  if (isKaraokeName(r.name)) return "karaoke";
  // Зугаа цэнгэл: "Golden Wiraka Billiards Club", "789 Pool Billiard", "Quest lab", "HAPPY LAND Playground".
  if (r.basicCategory === "gaming_venue" || (LEISURE_SOURCES.has(r.basicCategory ?? "") && /game cent/i.test(r.name)))
    return PC_GAME_NAME.test(r.name) ? "game" : "leisure";
  if (
    LEISURE_SOURCES.has(r.basicCategory ?? "") &&
    LEISURE_NAME.test(r.name) &&
    !EDUCATION.test(r.name) &&
    !PC_GAME_NAME.test(r.name)
  )
    return "leisure";
  const top = r.hierarchy[0];
  let c: Category | null = (r.basicCategory && MAP[r.basicCategory]) || null;
  if (!c && top === "shopping" && !SHOP_EXCLUDE.has(r.basicCategory ?? "") && !r.hierarchy.includes("vehicle_dealer"))
    c = "shop";
  if (!c) return null;
  // Facebook хуудасны ангилал алдаатай: балетын сургууль "фитнесс", аудио дэлгүүр "баар" гэх мэт (PC шалгалт 2026-12-19).
  if (EDUCATION.test(r.name)) return null;
  // Барилга, оффис ("Хангарьд Цамхаг" кафе гэж), лаборатори, аялал жуулчлал ("эрүүл мэндийн аялал") газар биш.
  if ((c === "food" || c === "cafe" || c === "bar") && OFFICE.test(r.name) && !FOOD_WORD.test(r.name)) return null;
  if (c === "health" && NOT_CLINIC.test(r.name)) return null;
  if (c === "health" && OPTICAL.test(r.name)) return "service";
  // "Safety LLC" гэх мэт ерөнхий health_care ангилалтай компани; "SantsoMed LLC", "New Remedy LLC" хэвээр.
  if (
    c === "health" &&
    r.basicCategory === "health_care" &&
    /llc|ххк/i.test(r.name) &&
    !HEALTH_NAME.test(r.name) &&
    !/dent|шүд|эм\b|med|мед|remedy|pharm/i.test(r.name)
  )
    return null;
  if (c === "beauty" && /dental|dent\b|шүд/i.test(r.name)) return "health";
  if (/\bpet\b|нохой|муур/i.test(r.name) && (c === "beauty" || c === "shop" || c === "health")) return "service";
  // Гоо сайхны "clinic", мал эмнэлгийг хүний эмнэлэг болгохгүй (PC шалгалт 2026-12-19).
  if (
    HEALTH_NAME.test(r.name) &&
    !VET_NAME.test(r.name) &&
    !BEAUTY_NAME.test(r.name) &&
    r.basicCategory !== "animal_or_pet_service" &&
    !["health", "pharmacy", "beauty"].includes(c)
  )
    return "health";
  // Салбар биш байгууллага, оффис: банкны ангилалд "World Bank", "Khan Tower"; кино театрт "Mongol Kino Uildver", "KAIDU MALL".
  if (c === "bank" && NOT_BRANCH.test(r.name)) return null;
  // "Nadeshiko Travel Service LLC" amusement_park гэж; "EcoCamp Аяллын дэлгүүр" hiking зам гэж (dry run 2026-12-20).
  if (c === "leisure" && /travel|tour|аялал жуулчлал|llc|ххк/i.test(r.name)) return null;
  if (c === "leisure" && STORE.test(r.name)) return "shop";
  if (c === "cinema" && NOT_CINEMA.test(r.name)) return null;
  if ((c === "bar" || c === "gym") && STORE.test(r.name) && !NOT_STORE.test(r.name)) return "shop";
  if (LAUNDRY.test(r.name)) return "service";
  if ((c === "pharmacy" || c === "shop" || c === "food") && BEAUTY_NAME.test(r.name)) return "beauty";
  if (c === "health" && /salon|салон|hair|үсчин/i.test(r.name)) return "beauty";
  return c;
}

/** Бодит газар гэж үзэх эсэх: итгэлцүүр, хаагдаагүй, онлайн биш. */
export function keepRecord(r: OvertureRecord, minConfidence: number): boolean {
  return !r.closed && r.confidence >= minConfidence && r.name.trim().length >= 2 && !ONLINE.test(r.name);
}

/**
 * Хаяг нь тодорхойгүй Facebook хуудсууд хот/дүүргийн төв цэг дээр овоороод байдаг (жишээ нь 494 газар нэг цэгт).
 * Яг ижил координаттай `limit`-ээс олон газрыг байршил нь итгэлгүй гэж хасна.
 */
export function dropPiledPoints<T extends { lat: number; lng: number }>(list: T[], limit = 3): T[] {
  const key = (r: T) => `${r.lat.toFixed(5)},${r.lng.toFixed(5)}`;
  const n = new Map<string, number>();
  for (const r of list) n.set(key(r), (n.get(key(r)) ?? 0) + 1);
  return list.filter((r) => (n.get(key(r)) ?? 0) <= limit);
}

/** Overture дотроо давхардсан (нэг хуудас 2 удаа): ижил нэр, 100 м дотор бол итгэлцүүр өндрийг нь үлдээнэ. */
export function dedupeOverture<
  T extends { name: string; lat: number; lng: number; confidence: number; category: string | null },
>(list: T[]): T[] {
  const sorted = [...list].sort((a, b) => b.confidence - a.confidence);
  const kept: T[] = [];
  const grid = new Map<string, T[]>();
  const cell = (lat: number, lng: number) => `${Math.floor(lat / 0.001)},${Math.floor(lng / 0.0015)}`;
  for (const r of sorted) {
    const cLat = Math.floor(r.lat / 0.001);
    const cLng = Math.floor(r.lng / 0.0015);
    let dup: T | undefined;
    for (let i = -1; i <= 1 && !dup; i++)
      for (let j = -1; j <= 1 && !dup; j++)
        dup = (grid.get(`${cLat + i},${cLng + j}`) ?? []).find(
          (k) => k.category === r.category && sameName(k.name, r.name),
        );
    if (dup) {
      // Хасагдах давхардлын утас, вэб, хаягийг үлдэх бичлэгт нөхнө (алдагдахгүй).
      const d = dup as T & { phone?: string | null; website?: string | null; address?: string | null };
      const x = r as T & { phone?: string | null; website?: string | null; address?: string | null };
      if ("phone" in x) d.phone ??= x.phone;
      if ("website" in x) d.website ??= x.website;
      if ("address" in x) d.address ??= x.address;
      const xf = x as typeof x & { facebook?: string | null };
      if ("facebook" in xf) (d as typeof d & { facebook?: string | null }).facebook ??= xf.facebook;
      continue;
    }
    kept.push(r);
    const c = cell(r.lat, r.lng);
    grid.set(c, [...(grid.get(c) ?? []), r]);
  }
  return kept;
}

/** "+97699112233" → "9911 2233". */
export function formatPhone(p: string | null): string | null {
  if (!p) return null;
  const d = p.replace(/[^\d]/g, "").replace(/^976/, "");
  return d.length === 8 ? `${d.slice(0, 4)} ${d.slice(4)}` : p.trim();
}

const NOT_OWN_SITE =
  /(^|\.)(facebook|fb|instagram|twitter|x|tiktok|youtube|google|goo|bit|linktr|caak|ikon|news|gogo|unuudur|zarig|unegui)\.(com|mn|me|ly|gl|ee)$/i;

/** Гадны өгөгдлийн вэб хаяг → http(s) холбоос. "www.x.mn"-д https:// нэмнэ; javascript: гэх мэтийг хаяна. */
export function httpUrl(raw: string | null | undefined): string | null {
  const first = raw?.split(";")[0]?.trim();
  if (!first) return null;
  try {
    const url = new URL(/^[a-z]+:/i.test(first) ? first : `https://${first}`);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
}

/** Зөвхөн http(s) холбоос (javascript: гэх мэтийг хаана). */
export function safeWebsite(u: string | null): string | null {
  if (!u) return null;
  try {
    const url = new URL(u.trim());
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    // Мэдээний сайт, сошиал нь газрын өөрийн вэб биш (Facebook-ийн хуудаснаас "caak.mn" гэх мэт ирдэг).
    if (NOT_OWN_SITE.test(url.hostname)) return null;
    return url.toString();
  } catch {
    return null;
  }
}
