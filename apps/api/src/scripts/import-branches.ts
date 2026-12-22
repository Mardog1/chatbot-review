// Сүлжээ компаниудын өөрийн вэбсайтаас авсан салбарын жагсаалтыг (data/brand-branches.csv) санд нэгтгэнэ (decision 0018).
// Цэвэрлэх pipeline: raw-г place_sources.raw-д хадгална → утас/цаг/хаягийг стандартчилна → муу мөрийг шүүнэ (УБ-ээс гадуур,
// овоорсон цэг) → OSM/Overture-ийн газартай нэгтгэнэ (брэндийн нэрээр, 100 м) → талбарыг эх сурвалжийн эрэмбээр сонгоно →
// эргэлзээтэйг places.merge_candidates-д (scripts/review-merges.js-ээр шалгана).
// Ажиллуулах (OSM, Overture import-ийн ДАРАА): docker compose exec api node dist/scripts/import-branches.js
//   DRY_RUN=1                 (санд бичихгүй, тоо, жишээг л хэвлэнэ)
//   BRANCHES_CSV=<зам>        (анхдагч: data/brand-branches.csv)
// Эх сурвалж: tdbm.mn, xacbank.mn, statebank.mn, mobicom.mn, skytel.mn, apteka.mn (2026-12-21 татсан; robots.txt, нөхцөлийг
// шалгасан). Зөвхөн баримт мэдээлэл (нэр, хаяг, координат, утас, цаг); лого авахгүй (Apteka, Монгол шуудангийн нөхцөл хориглодог).
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { loadConfig } from "../config.js";
import { createDb, migrate } from "../db.js";
import { BRANDS, branchToInput, parseCsv } from "../modules/places/branches.js";
import { piledIndexes } from "../modules/places/normalize.js";
import { createPlacesService, type PlaceInput } from "../modules/places/service.js";

const DRY = process.env.DRY_RUN === "1";
const CSV = process.env.BRANCHES_CSV ?? join(import.meta.dirname, "..", "..", "data", "brand-branches.csv");

async function main() {
  const raw = parseCsv(await readFile(CSV, "utf8"));
  const stats = { total: raw.length, unknownBrand: 0, outsideUb: 0, piled: 0, noName: 0 };
  const rows: (PlaceInput & { raw: Record<string, string> })[] = [];
  for (const r of raw) {
    const x = branchToInput(r);
    if (typeof x === "string") stats[x]++;
    else rows.push(x as PlaceInput & { raw: Record<string, string> });
  }
  // Нэг брэндийн дотор яг ижил цэгт 3-аас олон салбар бол координат нь таамаг (төв оффисын цэг).
  const drop = new Set<number>();
  for (const src of Object.keys(BRANDS)) {
    const idx = rows.map((r, i) => (r.source === `brand:${src}` ? i : -1)).filter((i) => i >= 0);
    for (const k of piledIndexes(idx.map((i) => rows[i]!))) drop.add(idx[k]!);
  }
  stats.piled = drop.size;
  const clean = rows.filter((_, i) => !drop.has(i));
  console.log("Шүүлт:", stats, "үлдсэн:", clean.length);

  const parsedHours = clean.filter((r) => r.openingHours).length;
  console.log(`Цагийн хуваарийг OSM хэлбэрт оруулж чадсан: ${parsedHours}/${clean.length}`);
  if (DRY) {
    for (const r of clean.slice(0, 15))
      console.log(`  ${r.name} | ${r.phone} | ${r.openingHours ?? `(${r.raw.opening_hours})`} | ${r.address}`);
    return;
  }

  const config = loadConfig();
  const db = createDb(config.DATABASE_URL);
  await migrate(db, join(import.meta.dirname, "..", "..", "migrations"));
  const places = createPlacesService(db);
  const out = { merged: 0, added: 0, updated: 0 };
  for (const r of clean) {
    const res = await places.mergeExternal(r);
    if (res.merged) out.merged++;
    else if (res.isNew) out.added++;
    else out.updated++;
  }
  const pending = await places.mergeCandidates({ limit: 500 });
  console.log(`Одоо байгаа газартай нэгтгэсэн: ${out.merged}, шинээр нэмсэн: ${out.added}, шинэчилсэн: ${out.updated}`);
  console.log(`Шалгах дараалалд байгаа эргэлзээтэй давхардал: ${pending.length} (node dist/scripts/review-merges.js)`);
  await db.end();
}

if (process.argv[1]?.endsWith("import-branches.js") || process.argv[1]?.endsWith("import-branches.ts")) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
