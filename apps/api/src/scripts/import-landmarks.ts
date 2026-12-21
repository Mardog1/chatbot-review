// Түгээмэл нэрсийг (src/data/ub-landmarks.ts) places.areas-д source='curated' гэж хадгална.
// Координатыг гараар бичихгүй: эхлээд OSM-оос татсан places.areas-аас нэрээр, олдохгүй бол Nominatim-аас хайна.
// Ажиллуулах (import-osm.js-ийн ДАРАА): docker compose exec api node dist/scripts/import-landmarks.js
// Nominatim usage policy: секундэд 1-ээс бага хүсэлт, нэг удаагийн import. Хэрэглэгчийн хүсэлт бүрт дуудахгүй.
import { join } from "node:path";
import { loadConfig } from "../config.js";
import { UB_LANDMARKS } from "../data/ub-landmarks.js";
import { createDb, migrate } from "../db.js";
import { placeKey } from "../lexicon/location.js";
import { cleanName, createAreasService } from "../modules/places/areas.js";

const NOMINATIM = process.env.NOMINATIM_URL ?? "https://nominatim.openstreetmap.org/search";
const VIEWBOX = "106.70,48.05,107.20,47.80"; // left,top,right,bottom (УБ)
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Nominatim ойролцоо нэрийг буцааж болно ("11-р хороолол" → "1-р хороолол"). Дугаар ба нэрийн түлхүүр таарахыг шаардана. */
function sameName(q: string, found: string): boolean {
  const digits = (x: string) => (x.match(/\d+/g) ?? []).join(",");
  if (digits(q) !== digits(found)) return false;
  // "Улсын"/"Монгол улсын" эхлэлийг хасаж харьцуулна ("Улсын цирк" = "Монгол улсын цирк").
  const head = /^(монгол улсын|улсын|монголын)\s+/i;
  const a = placeKey(cleanName(q).replace(head, ""));
  const b = placeKey(cleanName(found).replace(head, ""));
  return b.includes(a) || a.includes(b);
}

async function nominatim(q: string): Promise<{ lat: number; lng: number } | null> {
  const url = `${NOMINATIM}?${new URLSearchParams({ q, format: "jsonv2", limit: "1", countrycodes: "mn", viewbox: VIEWBOX, bounded: "1" })}`;
  const res = await fetch(url, {
    headers: { "user-agent": "chatbot-review-landmark-import/0.1", "accept-language": "mn" },
  });
  await sleep(1100);
  if (!res.ok) return null;
  const [hit] = (await res.json()) as { lat: string; lon: string; name?: string; display_name?: string }[];
  if (!hit || !sameName(q, hit.name || hit.display_name?.split(",")[0] || "")) return null;
  return { lat: Number(hit.lat), lng: Number(hit.lon) };
}

async function main() {
  const config = loadConfig();
  const db = createDb(config.DATABASE_URL);
  await migrate(db, join(import.meta.dirname, "..", "..", "migrations"));
  const areas = createAreasService(db);
  const osm = await db.query<{ name: string; lat: number; lng: number }>(
    "SELECT name, lat, lng FROM places.areas WHERE source = 'osm'",
  );

  const missing: string[] = [];
  for (const lm of UB_LANDMARKS) {
    let at: { lat: number; lng: number; via: string } | null = null;
    for (const q of lm.lookup) {
      const want = q.toLowerCase();
      const rows = osm.rows.filter((r) => r.name.toLowerCase() === want || cleanName(r.name).toLowerCase() === want);
      if (rows.length) {
        // Ижил нэртэй хэд байвал (буудлын 2 тал) дунджийг авна; хол зайтай бол эхнийх.
        const first = rows[0]!;
        const near = rows.filter((r) => Math.abs(r.lat - first.lat) < 0.01 && Math.abs(r.lng - first.lng) < 0.015);
        // Ижил нэртэй өөр өөр газар байвал аль нь болохыг мэдэхгүй: дараагийн lookup нэр рүү шилжинэ.
        if (near.length !== rows.length) {
          console.log(`  ${lm.name}: "${q}" нэртэй ${rows.length} газар өөр өөр байршилд, алгасав`);
          continue;
        }
        at = {
          lat: near.reduce((s, r) => s + r.lat, 0) / near.length,
          lng: near.reduce((s, r) => s + r.lng, 0) / near.length,
          via: `osm:${q}`,
        };
        break;
      }
    }
    if (!at) {
      for (const q of lm.lookup) {
        const hit = await nominatim(q);
        if (hit) {
          at = { ...hit, via: `nominatim:${q}` };
          break;
        }
      }
    }
    if (!at) {
      missing.push(lm.name);
      // Өмнө буруу координатаар хадгалагдсан байж болно. Устгах нь эзэмшигчийн өгөгдөл тул зөвхөн PRUNE_LABELS-д нэрлэсэн нэрсийг (";"-ээр тусгаарлана, зөвхөн curated мөр).
      const prune = (process.env.PRUNE_LABELS ?? "").split(";").map((x) => x.trim());
      if (prune.includes(lm.name)) {
        const r = await db.query("DELETE FROM places.areas WHERE source = 'curated' AND label = $1", [lm.name]);
        if (r.rowCount) console.log(`  ${lm.name}: хуучин ${r.rowCount} мөрийг устгав (PRUNE_LABELS)`);
      }
      continue;
    }
    const slug = lm.name;
    for (const [i, name] of [lm.name, ...lm.aliases].entries()) {
      await areas.upsert({
        source: "curated",
        sourceId: `${slug}${i ? `#${i}` : ""}`,
        name,
        kind: "landmark",
        lat: at.lat,
        lng: at.lng,
        label: lm.name,
      });
    }
    console.log(`✓ ${lm.name}  ${at.lat.toFixed(5)},${at.lng.toFixed(5)}  (${at.via})`);
  }
  console.log(`Хадгалсан: ${UB_LANDMARKS.length - missing.length}/${UB_LANDMARKS.length}`);
  if (missing.length) console.log(`Олдоогүй (lookup нэрийг засах шаардлагатай): ${missing.join(", ")}`);
  // Өөр өөр нэр нэг цэгт буусан бол аль нэг нь буруу байх магадлалтай.
  const saved = await db.query<{ label: string; lat: number; lng: number }>(
    "SELECT DISTINCT label, round(lat::numeric, 4)::float AS lat, round(lng::numeric, 4)::float AS lng FROM places.areas WHERE source = 'curated'",
  );
  const byPoint = new Map<string, string[]>();
  for (const r of saved.rows) byPoint.set(`${r.lat},${r.lng}`, [...(byPoint.get(`${r.lat},${r.lng}`) ?? []), r.label]);
  for (const [pt, labels] of byPoint)
    if (labels.length > 1) console.log(`Анхаар: ${labels.join(", ")} нэг цэгт (${pt})`);
  await db.end();
}

main().catch((e) => {
  console.error("Landmark import алдаа:", (e as Error).message);
  process.exit(1);
});
