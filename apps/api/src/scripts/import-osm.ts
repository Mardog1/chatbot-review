// OpenStreetMap-аас Улаанбаатарын газруудыг татаж places.places-д, хороолол/зах/буудлын нэрсийг
// places.areas-д upsert хийнэ (chat-д "1-р хороололд байна" гэж бичихэд байршил олоход).
// Ажиллуулах: docker compose exec api node dist/scripts/import-osm.js
// Лиценз: OSM өгөгдөл ODbL. Апп-д "© OpenStreetMap contributors" гэж заавал харуулна.

import { join } from "node:path";
import { loadConfig } from "../config.js";
import { createDb, migrate } from "../db.js";
import { createAreasService } from "../modules/places/areas.js";
import { normalizeFacebook, normalizePhone } from "../modules/places/normalize.js";
import { type Category, createPlacesService } from "../modules/places/service.js";
import { createReviewsService } from "../modules/reviews/service.js";
import { BEAUTY_NAME, isKaraokeName, LEISURE_NAME, leisureKind, PC_GAME_NAME } from "./name-rules.js";
import { httpUrl } from "./overture-rules.js";

const OVERPASS = process.env.OVERPASS_URL ?? "https://overpass-api.de/api/interpreter";
// Улаанбаатарын ойролцоох хүрээ (south, west, north, east).
const BBOX = process.env.OSM_BBOX ?? "47.80,106.70,48.05,107.20";

const QUERY = `[out:json][timeout:120];
(
  nwr["amenity"~"^(restaurant|fast_food|food_court|cafe|fuel|cinema|pharmacy)$"]["name"](${BBOX});
  nwr["shop"~"^(supermarket|convenience|mall|cosmetics|beauty|department_store)$"]["name"](${BBOX});
  nwr["leisure"~"^(fitness_centre|sports_centre|sports_hall|swimming_pool|ice_rink|sauna)$"]["name"](${BBOX});
  nwr["amenity"~"^(gym|bar|pub|nightclub|clinic|hospital|dentist|doctors|car_wash|bank|bureau_de_change|post_office|veterinary)$"]["name"](${BBOX});
  nwr["amenity"="atm"](${BBOX});
  nwr["shop"~"^(hairdresser|massage|car_repair|car_parts|tyres|laundry|dry_cleaning|tailor|shoe_repair|copyshop|photo|optician|mobile_phone|computer|electronics|nutrition_supplements)$"]["name"](${BBOX});
  nwr["craft"~"^(shoemaker|tailor|key_cutter|photographer)$"]["name"](${BBOX});
  nwr["amenity"~"^(internet_cafe|karaoke_box)$"]["name"](${BBOX});
  nwr["leisure"~"^(amusement_arcade|bowling_alley|escape_game|adult_gaming_centre|trampoline_park|water_park|miniature_golf|golf_course|playground)$"]["name"](${BBOX});
  nwr["tourism"="theme_park"]["name"](${BBOX});
  nwr["sport"~"^(tennis|table_tennis|climbing|billiards|bowling|10pin|karting|paintball|laser_tag|trampoline)$"]["name"](${BBOX});
  node["natural"="peak"]["name"](${BBOX});
  node["tourism"="viewpoint"]["name"](${BBOX});
  nwr["name"~"(karaoke|караоке|Караоке|Karaoke|KARAOKE)"](${BBOX});
);
out center meta;`;

// Байршил заахад хэрэглэдэг нэрс: хороолол, автобусны буудал, зах, их сургууль, эмнэлэг, том төв, цэцэрлэгт хүрээлэн.
const AREA_QUERY = `[out:json][timeout:180];
(
  nwr["place"~"^(suburb|neighbourhood|quarter|locality|village|hamlet|square)$"]["name"](${BBOX});
  node["highway"="bus_stop"]["name"](${BBOX});
  nwr["amenity"~"^(marketplace|university|college|hospital|bus_station|theatre)$"]["name"](${BBOX});
  nwr["shop"~"^(mall|department_store)$"]["name"](${BBOX});
  nwr["tourism"~"^(hotel|attraction|museum)$"]["name"](${BBOX});
  nwr["leisure"~"^(park|stadium)$"]["name"](${BBOX});
);
out center tags;`;

function areaKind(t: Record<string, string>): string {
  if (t.place) return t.place;
  if (t.highway === "bus_stop") return "bus_stop";
  return t.amenity ?? t.shop ?? t.tourism ?? t.leisure ?? "landmark";
}

// Overpass ачаалалтай үед 502/504 өгдөг тул query бүрийг тусад нь 4 хүртэл удаа давтана.
async function overpass(query: string): Promise<El[]> {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(OVERPASS, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded", "user-agent": "chatbot-review-osm-import/0.1" },
      body: new URLSearchParams({ data: query }),
    }).catch((e: Error) => ({ ok: false, status: e.name }) as const);
    if (res.ok) return ((await (res as Response).json()) as { elements: El[] }).elements;
    if (attempt >= 4) throw new Error(`Overpass ${res.status}`);
    console.log(`Overpass ${res.status}, ${attempt * 15} секундын дараа дахин оролдоно…`);
    await new Promise((r) => setTimeout(r, attempt * 15_000));
  }
}

// CLEANUP=preview|apply (анхдагч off): шүүлтэд орохгүй болсон OSM газрыг жагсаах / устгах.
const CLEANUP = (process.env.CLEANUP ?? "off") as "off" | "preview" | "apply";
if (!["off", "preview", "apply"].includes(CLEANUP)) throw new Error("CLEANUP нь preview эсвэл apply");

// ONLY=places эсвэл ONLY=areas: зөвхөн нэгийг нь татна.
const ONLY = process.env.ONLY ?? "";

interface El {
  type: "node" | "way" | "relation";
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
  /** Сүүлийн засварын огноо ("out meta"): удаан засваргүй газар баталгаагүй гэж тооцогдоно (decision 0021). */
  timestamp?: string;
}

/** Нэрээр нь тодорхой: караоке нь OSM-д ихэвчлэн bar/nightclub гэж бүртгэгдсэн. */
const isKaraoke = (t: Record<string, string>) => isKaraokeName(`${t.name ?? ""} ${t["name:mn"] ?? ""}`);

// "Цэцээ гүн" (Богд хан уулын оргил) нь " гүн"-ээр төгсдөг; "Гүнгэрваа" тохирохгүй.
const MOUNTAIN_NAME = /уул|хад|оргил|хайрхан|толгой|\sгүн$|peak|rock|mount/i;
const LEISURE_TAGS = new Set([
  "amusement_arcade",
  "bowling_alley",
  "escape_game",
  "trampoline_park",
  "water_park",
  "miniature_golf",
  "golf_course",
  "playground",
]);
const LEISURE_SPORTS = new Set([
  "tennis",
  "table_tennis",
  "climbing",
  "billiards",
  "bowling",
  "10pin",
  "karting",
  "paintball",
  "laser_tag",
  "trampoline",
]);

/** places.kind: chat-ын дэд төрөлд (SUBTYPES) ашиглана. */
function kindOf(t: Record<string, string>): string | null {
  if (isKaraoke(t)) return "karaoke_box";
  if (t.natural === "peak" || t.tourism === "viewpoint") return "hiking";
  // Нэр нь илүү тодорхой ("Биллярд теннис" sport=tennis гэж тэмдэглэгдсэн).
  const byName = leisureKind(t.name ?? "");
  if (byName && (LEISURE_TAGS.has(t.leisure ?? "") || LEISURE_SPORTS.has(t.sport ?? ""))) return byName;
  if (t.sport === "billiards") return "billiards";
  if (t.sport === "tennis" || t.sport === "table_tennis") return "tennis";
  if (t.sport === "climbing") return "climbing";
  if (t.sport === "karting") return "karting";
  if (t.sport === "trampoline") return "trampoline_park";
  if (t.sport === "bowling" || t.sport === "10pin") return "bowling_alley";
  // Зугаа цэнгэлд amenity (bench г.м.) биш leisure/sport tag нь утга төгөлдөр.
  if (LEISURE_TAGS.has(t.leisure ?? "")) return t.leisure!;
  return t.amenity ?? t.shop ?? t.leisure ?? t.tourism ?? t.craft ?? byName ?? null;
}

function categoryOf(t: Record<string, string>): Category | null {
  const c = categoryOfTags(t);
  if ((c === "pharmacy" || c === "shop" || c === "food") && BEAUTY_NAME.test(t.name ?? "")) return "beauty";
  return c;
}

function categoryOfTags(t: Record<string, string>): Category | null {
  if (isKaraoke(t) || t.amenity === "karaoke_box") return "karaoke";
  if (t.amenity === "internet_cafe" || t.leisure === "adult_gaming_centre") return "game";
  if ((LEISURE_TAGS.has(t.leisure ?? "") || LEISURE_SPORTS.has(t.sport ?? "")) && PC_GAME_NAME.test(t.name ?? ""))
    return "game";
  // Hiking: нэртэй оргил; үзэх цэг (tourism=viewpoint) зөвхөн уул/хад нэртэй. OSM-д байгууллага, дэлгүүрийг viewpoint гэж
  // буруу тэмдэглэсэн байсан (МОНЦАМЭ, Нийслэлийн шүүх; PC шалгалт 2026-12-20).
  if (t.tourism === "viewpoint" && !MOUNTAIN_NAME.test(t.name ?? "")) return null;
  // Тоглоомын талбай: ихэнх нь "Тоглоомын талбай", "38ийн талбай" гэх хашааны талбай; зөвхөн тоглоомын төв/playground нэртэйг.
  if (t.leisure === "playground" && !LEISURE_NAME.test(t.name ?? "")) return null;
  // Зугаа цэнгэл (эзэмшигч 2026-12-20): боулинг, биллиард, батут, теннис, авиралт, картинг, тоглоомын төв, hiking (оргил, үзэх цэг).
  if (LEISURE_TAGS.has(t.leisure ?? "") || t.tourism === "theme_park" || LEISURE_SPORTS.has(t.sport ?? ""))
    return "leisure";
  if (t.natural === "peak" || t.tourism === "viewpoint") return "leisure";
  switch (t.amenity) {
    case "restaurant":
    case "fast_food":
    case "food_court":
      return "food";
    case "cafe":
      return "cafe";
    case "fuel":
      return "fuel";
    case "cinema":
      return "cinema";
    case "pharmacy":
      return "pharmacy";
    case "gym":
      return "gym";
    case "bar":
    case "pub":
    case "nightclub":
      return "bar";
    case "clinic":
    case "hospital":
    case "dentist":
    case "doctors":
      return "health";
    case "car_wash":
      return "auto";
    case "bank":
    case "atm":
    case "bureau_de_change":
      return "bank";
    case "post_office":
    case "veterinary":
      return "service";
  }
  switch (t.leisure) {
    case "fitness_centre":
    case "sports_centre":
    case "sports_hall":
    case "swimming_pool":
    case "ice_rink":
      return "gym";
    case "sauna":
      return "beauty";
  }
  if (t.craft) return "service";
  switch (t.shop) {
    case "cosmetics":
    case "beauty":
    case "hairdresser":
    case "massage":
      return "beauty";
    case "car_repair":
    case "car_parts":
    case "tyres":
      return "auto";
    case "laundry":
    case "dry_cleaning":
    case "tailor":
    case "shoe_repair":
    case "copyshop":
    case "photo":
    case "optician":
      return "service";
    case "nutrition_supplements":
    case "mobile_phone":
    case "computer":
    case "electronics":
    case "supermarket":
    case "convenience":
    case "mall":
    case "department_store":
      return "shop";
  }
  return null;
}

function addressOf(t: Record<string, string>): string | null {
  const parts = [t["addr:district"], t["addr:subdistrict"], t["addr:street"], t["addr:housenumber"]].filter(Boolean);
  return parts.length ? parts.join(", ") : (t["addr:full"] ?? null);
}

async function main() {
  const config = loadConfig();
  const db = createDb(config.DATABASE_URL);
  await migrate(db, join(import.meta.dirname, "..", "..", "migrations"));
  const places = createPlacesService(db);

  const runStart = new Date((await db.query<{ now: Date }>("SELECT now() AS now")).rows[0]!.now);
  console.log(`Overpass-аас татаж байна (${BBOX})…`);
  const elements = ONLY === "areas" ? [] : await overpass(QUERY);

  let saved = 0;
  const byCat: Record<string, number> = {};
  for (const el of elements) {
    const t = el.tags ?? {};
    const cat = categoryOf(t);
    const lat = el.lat ?? el.center?.lat;
    const lng = el.lon ?? el.center?.lon;
    // Нэргүй ATM-д банкны нэр (brand/operator) өгнө, тэр ч алга бол алгасна.
    const atmOwner = t.brand ?? t.operator;
    const name = t["name:mn"] ?? t.name ?? (t.amenity === "atm" && atmOwner ? `${atmOwner} ATM` : undefined);
    if (!cat || lat == null || lng == null || !name) continue;
    await places.upsert({
      source: "osm",
      sourceId: `${el.type}/${el.id}`,
      name,
      category: cat,
      lat,
      lng,
      address: addressOf(t),
      attribution: "© OpenStreetMap contributors (ODbL)",
      kind: kindOf(t),
      openingHours: t.opening_hours ?? null,
      phone: normalizePhone(t.phone ?? t["contact:phone"] ?? null) ?? t.phone ?? t["contact:phone"] ?? null,
      website: httpUrl(t.website ?? t["contact:website"]),
      facebook: normalizeFacebook(t["contact:facebook"] ?? null),
      license: "ODbL-1.0",
      // Хаагдсан эсэхийн дүрэмд (disused, end_date ...) tag ба засварын огноо. Засварлагчийн нэрийг хадгалахгүй.
      raw: { tags: t, ts: el.timestamp ?? null },
    });
    saved++;
    byCat[cat] = (byCat[cat] ?? 0) + 1;
  }
  if (ONLY !== "areas") console.log(`Хадгалсан: ${saved}`, byCat);

  // CLEANUP=preview|apply: энэ удаагийн шүүлтэд орохгүй болсон (OSM-оос хасагдсан, эсвэл дүрэм өөрчлөгдсөн) OSM газрыг
  // жагсаана / устгана. Review-тэй, хадгалсан, өөр эх сурвалжтай газрыг хэзээ ч устгахгүй. apply нь эзэмшигчийн зөвшөөрлөөр.
  if (CLEANUP !== "off" && ONLY !== "areas" && elements.length) {
    const reviews = createReviewsService(db, { displayName: async () => null });
    const canRemove = async (id: string) => !(await reviews.stats([id])).has(id);
    const stale = await places.pruneStale("osm", runStart, canRemove, CLEANUP === "apply");
    console.log(
      `Цэвэрлэгээ (${CLEANUP}): шүүлтэд орохгүй болсон OSM газар ${stale.count}${CLEANUP === "apply" ? " устгасан" : " (устгаагүй)"}`,
    );
    for (const n of stale.sample) console.log(`  ${n}`);
  }

  // Байршлын нэрс. Нэг газар олон нэртэй байж болно ("Хархорин" / "Хар хорин"), тус бүрийг хадгална.
  console.log("Хороолол, буудал, захын нэрсийг татаж байна…");
  const areas = createAreasService(db);
  let areaCount = 0;
  const byKind: Record<string, number> = {};
  for (const el of ONLY === "places" ? [] : await overpass(AREA_QUERY)) {
    const t = el.tags ?? {};
    const lat = el.lat ?? el.center?.lat;
    const lng = el.lon ?? el.center?.lon;
    if (lat == null || lng == null) continue;
    const kind = areaKind(t);
    const names = [
      ...new Set(
        [t["name:mn"], t.name, t.alt_name, t.old_name, t["name:en"], t.short_name]
          .flatMap((n) => (n ? n.split(";") : []))
          .map((n) => n.trim())
          .filter(Boolean),
      ),
    ];
    for (const [i, name] of names.entries()) {
      await areas.upsert({ source: "osm", sourceId: `${el.type}/${el.id}${i ? `#${i}` : ""}`, name, kind, lat, lng });
      areaCount++;
    }
    byKind[kind] = (byKind[kind] ?? 0) + 1;
  }
  console.log(`Байршлын нэр: ${areaCount}`, byKind);
  await db.end();
}

main().catch((e) => {
  console.error("OSM import алдаа:", (e as Error).message);
  process.exit(1);
});
