// Нээлтийн өмнө гараар шалгах газрын жагсаалт (decision 0028, 4-р давхарга). Chat санал болгох магадлал өндөр газрыг
// тооцно: УБ-ийн газар/хорооллын цэг бүрт (places.areas) ангилал бүрээр chat-ын эрэмбээр эхний TOP газрыг авч, хэдэн
// удаа гарсныг тоолно. Баталгаагүй (verified_at хоосон) газрыг олон гарснаас нь эхлүүлж CSV болгоно.
// Шалгасан газрыг газрын хуудсаар "Ажиллаж байна" / "Хаагдсан" гэж тэмдэглэнэ (эзэмшигчийн бүртгэлээр).
// Ажиллуулах: docker compose exec api node dist/scripts/export-check-list.js > check-list.csv
//   LIMIT=300   жагсаалтын урт
//   TOP=5       цэг, ангилал бүрт chat-ын харуулдаг тоо
//   ALL=1       баталгаатай газрыг ч оруулна
// Санд юу ч бичихгүй.

import { loadConfig } from "../config.js";
import { createDb } from "../db.js";
import { CATEGORIES } from "../lexicon/intents.js";
import { createPlacesService, type Place } from "../modules/places/service.js";

const LIMIT = Number(process.env.LIMIT ?? 300);
const TOP = Number(process.env.TOP ?? 5);
const ALL = process.env.ALL === "1";
// Chat-ын хайлтын радиус (chat/search.ts RADIUS_M).
const RADIUS_M = 5_000;

const csv = (v: unknown) => {
  const s = v === null || v === undefined ? "" : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

async function main() {
  const config = loadConfig();
  const db = createDb(config.DATABASE_URL);
  const places = createPlacesService(db);
  const areas = await db.query<{ name: string; lat: number; lng: number }>("SELECT name, lat, lng FROM places.areas");
  const seen = new Map<string, { place: Place; shown: number; areas: Set<string> }>();
  for (const a of areas.rows)
    for (const category of CATEGORIES) {
      const found = await places.nearby({ lat: a.lat, lng: a.lng, category, radiusM: RADIUS_M, limit: TOP });
      for (const p of found) {
        const s = seen.get(p.id) ?? { place: p, shown: 0, areas: new Set<string>() };
        s.shown++;
        s.areas.add(a.name);
        seen.set(p.id, s);
      }
    }
  const list = [...seen.values()]
    .filter((s) => ALL || !s.place.verified)
    .sort((x, y) => y.shown - x.shown)
    .slice(0, LIMIT);
  console.error(
    `Цэг: ${areas.rows.length}, chat-д гарах газар: ${seen.size}, үүнээс баталгаагүй: ${[...seen.values()].filter((s) => !s.place.verified).length}, жагсаалтад: ${list.length}`,
  );
  console.log(
    [
      "rank",
      "shown",
      "name",
      "category",
      "status",
      "verified",
      "phone",
      "address",
      "lat",
      "lng",
      "map",
      "page",
      "near",
    ].join(","),
  );
  for (const [i, s] of list.entries()) {
    const p = s.place;
    console.log(
      [
        i + 1,
        s.shown,
        p.name,
        p.category,
        p.status ?? "open",
        p.verified ? "yes" : "no",
        p.phone,
        p.address,
        p.lat.toFixed(6),
        p.lng.toFixed(6),
        `https://www.openstreetmap.org/?mlat=${p.lat}&mlon=${p.lng}#map=19/${p.lat}/${p.lng}`,
        `/places/${p.id}`,
        [...s.areas].slice(0, 3).join(" / "),
      ]
        .map(csv)
        .join(","),
    );
  }
  await db.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
