// OpenStreetMap-аас Улаанбаатарын газруудыг татаж places.places-д upsert хийнэ.
// Ажиллуулах: docker compose exec api node dist/scripts/import-osm.js
// Лиценз: OSM өгөгдөл ODbL. Апп-д "© OpenStreetMap contributors" гэж заавал харуулна.
import { loadConfig } from "../config.js";
import { createDb, migrate } from "../db.js";
import { createPlacesService, type Category } from "../modules/places/service.js";
import { join } from "node:path";

const OVERPASS = process.env.OVERPASS_URL ?? "https://overpass-api.de/api/interpreter";
// Улаанбаатарын ойролцоох хүрээ (south, west, north, east).
const BBOX = process.env.OSM_BBOX ?? "47.80,106.70,48.05,107.20";

const QUERY = `[out:json][timeout:120];
(
  nwr["amenity"~"^(restaurant|fast_food|food_court|cafe|fuel|cinema|pharmacy)$"]["name"](${BBOX});
  nwr["shop"~"^(supermarket|convenience|mall|cosmetics|beauty|department_store)$"]["name"](${BBOX});
);
out center tags;`;

interface El {
  type: "node" | "way" | "relation";
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

function categoryOf(t: Record<string, string>): Category | null {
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
  }
  switch (t.shop) {
    case "cosmetics":
    case "beauty":
      return "beauty";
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
  const res = await fetch(OVERPASS, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded", "user-agent": "chatbot-review-osm-import/0.1" },
    body: new URLSearchParams({ data: QUERY }),
  });
  if (!res.ok) throw new Error(`Overpass ${res.status}`);
  const data = (await res.json()) as { elements: El[] };

  let saved = 0;
  const byCat: Record<string, number> = {};
  for (const el of data.elements) {
    const t = el.tags ?? {};
    const cat = categoryOf(t);
    const lat = el.lat ?? el.center?.lat;
    const lng = el.lon ?? el.center?.lon;
    const name = t["name:mn"] ?? t.name;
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
    });
    saved++;
    byCat[cat] = (byCat[cat] ?? 0) + 1;
  }
  console.log(`Хадгалсан: ${saved}`, byCat);
  await db.end();
}

main().catch((e) => {
  console.error("OSM import алдаа:", (e as Error).message);
  process.exit(1);
});
