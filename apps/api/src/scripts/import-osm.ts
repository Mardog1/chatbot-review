// OpenStreetMap-аас Улаанбаатарын газруудыг татаж places.places-д, хороолол/зах/буудлын нэрсийг
// places.areas-д upsert хийнэ (chat-д "1-р хороололд байна" гэж бичихэд байршил олоход).
// Ажиллуулах: docker compose exec api node dist/scripts/import-osm.js
// Лиценз: OSM өгөгдөл ODbL. Апп-д "© OpenStreetMap contributors" гэж заавал харуулна.
import { loadConfig } from "../config.js";
import { createDb, migrate } from "../db.js";
import { createAreasService } from "../modules/places/areas.js";
import { createPlacesService, type Category } from "../modules/places/service.js";
import { join } from "node:path";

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
  nwr["leisure"~"^(amusement_arcade|bowling_alley|escape_game|adult_gaming_centre)$"]["name"](${BBOX});
  nwr["name"~"(karaoke|караоке|Караоке|Karaoke|KARAOKE)"](${BBOX});
);
out center tags;`;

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

// ONLY=places эсвэл ONLY=areas: зөвхөн нэгийг нь татна.
const ONLY = process.env.ONLY ?? "";

interface El {
  type: "node" | "way" | "relation";
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

/** Нэрээр нь тодорхой: караоке нь OSM-д ихэвчлэн bar/nightclub гэж бүртгэгдсэн. */
const isKaraoke = (t: Record<string, string>) => /karaoke|карао?кэ|караоке/i.test(`${t.name ?? ""} ${t["name:mn"] ?? ""}`);

/** OSM-д буруу tag-тай (жишээ нь amenity=pharmacy) ч нэр нь илт гоо сайхны газар: "Шүүдэр үсчин маникюр". */
const BEAUTY_NAME = /үсчин|маникюр|педикюр|салон|гоо сайхны салон|hair|nail|salon|barber/i;

function categoryOf(t: Record<string, string>): Category | null {
  const c = categoryOfTags(t);
  if ((c === "pharmacy" || c === "shop" || c === "food") && BEAUTY_NAME.test(t.name ?? "")) return "beauty";
  return c;
}

function categoryOfTags(t: Record<string, string>): Category | null {
  if (isKaraoke(t) || t.amenity === "karaoke_box") return "karaoke";
  if (t.amenity === "internet_cafe") return "game";
  if (["amusement_arcade", "bowling_alley", "escape_game", "adult_gaming_centre"].includes(t.leisure ?? "")) return "game";
  if (t.sport === "billiards" || t.sport === "bowling") return "game";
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
      kind: isKaraoke(t) ? "karaoke_box" : t.sport === "billiards" ? "billiards" : (t.amenity ?? t.shop ?? t.leisure ?? t.craft ?? null),
      openingHours: t.opening_hours ?? null,
    });
    saved++;
    byCat[cat] = (byCat[cat] ?? 0) + 1;
  }
  if (ONLY !== "areas") console.log(`Хадгалсан: ${saved}`, byCat);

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
    const names = [...new Set([t["name:mn"], t.name, t.alt_name, t.old_name, t["name:en"], t.short_name].flatMap((n) => (n ? n.split(";") : [])).map((n) => n.trim()).filter(Boolean))];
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
