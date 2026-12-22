// Foursquare Open Source Places-ийн УБ-ын газруудыг (data/foursquare-ub.csv) санд нэгтгэнэ (decision 0029).
// Анхдагчаар ЗӨВХӨН ТУРШИЛТ: санд юу ч бичихгүй, хэд нь нэгтгэгдэх, хэд нь шинэ болохыг хэвлэнэ.
// Ажиллуулах (OSM, Overture, брэндийн import-ийн ДАРАА):
//   docker compose exec api node dist/scripts/import-foursquare.js                  (туршилт)
//   docker compose exec -e LIST=1 api node dist/scripts/import-foursquare.js        (туршилт, шинэ газар бүрийг жагсаана)
//   docker compose exec -e IMPORT=apply api node dist/scripts/import-foursquare.js  (бичнэ; эзэмшигчийн зөвшөөрлөөр л)
// Зөвхөн Foursquare-д байгаа газар "unverified" (Шалгаагүй, жагсаалтын доор) болно: шинэчилсэн огноо нь нээлттэйн баталгаа биш.
// Foursquare-д хаагдсан гэсэн мөр шинэ газар нэмэхгүй; сангийн газартай таарвал тэр газрыг "unverified" болгоно, нуухгүй.
// Буцаах: docs/decisions/0029.
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { loadConfig } from "../config.js";
import { createDb, migrate } from "../db.js";
import { parseCsv } from "../modules/places/branches.js";
import { createPlacesService } from "../modules/places/service.js";
import { createPlaceStatusService } from "../modules/places/status-service.js";
import { createReviewsService } from "../modules/reviews/service.js";
import { prepareFoursquare } from "./foursquare-rules.js";

const APPLY = process.env.IMPORT === "apply";
const LIST = process.env.LIST === "1";
const CSV = process.env.FOURSQUARE_CSV ?? join(import.meta.dirname, "..", "..", "data", "foursquare-ub.csv");
const SAMPLE = 10;
const STATUS_BATCH = 200;

async function main() {
  const rows = parseCsv(await readFile(CSV, "utf8"));
  const { open, closed, skipped } = prepareFoursquare(rows);
  console.log(
    `CSV: ${rows.length} мөр. Хассан:`,
    skipped,
    `Үлдсэн: ${open.length}, хаагдсан тэмдэглэгээтэй: ${closed.length}`,
  );

  const db = createDb(loadConfig().DATABASE_URL);
  if (APPLY) await migrate(db, join(import.meta.dirname, "..", "..", "migrations"));
  const places = createPlacesService(db);
  const reviews = createReviewsService(db, { displayName: async () => null });
  const status = createPlaceStatusService(db, { lastReviewAt: reviews.lastReviewAt });
  const nameOf = async (id: string) => (await places.get(id))?.name ?? id;

  const count = { known: 0, merged: 0, added: 0 };
  const byCategory: Record<string, number> = {};
  const samples: string[] = [];
  const fresh: string[] = [];
  const touched = new Set<string>();
  for (const p of open) {
    const { known, options } = await places.mergeOptions(p);
    const target = known ?? options[0]?.id ?? null;
    if (known) count.known++;
    else if (target) {
      count.merged++;
      if (samples.length < SAMPLE)
        samples.push(`${p.name} → ${await nameOf(target)} (${Math.round(options[0]!.dist)} м)`);
    } else {
      count.added++;
      byCategory[p.category] = (byCategory[p.category] ?? 0) + 1;
      fresh.push(`${p.category}\t${p.name}\t${p.raw.date_refreshed}\t${p.lat},${p.lng}`);
    }
    if (APPLY) touched.add((await places.mergeExternal(p, { target })).id);
  }

  const closedHits: string[] = [];
  for (const p of closed) {
    const { known, options } = await places.mergeOptions(p);
    const target = known ?? options[0]?.id;
    if (!target) continue;
    closedHits.push(`${p.name} → ${await nameOf(target)} (хаагдсан: ${p.raw.date_closed || "тэмдэглэгээ"})`);
    // Хаагдсан мөрийн утас, вэб, хаягаар ажиллаж байж болох газрын мэдээллийг нөхөхгүй.
    if (APPLY) {
      await places.mergeExternal({ ...p, phone: null, website: null, address: null }, { target });
      touched.add(target);
    }
  }

  const ids = [...touched];
  for (let i = 0; i < ids.length; i += STATUS_BATCH)
    await status.refresh({ ids: ids.slice(i, i + STATUS_BATCH), apply: true });

  console.log(`Өмнө орсон: ${count.known}, одоо байгаа газартай нэгтгэгдэх: ${count.merged}, шинэ: ${count.added}`);
  console.log("Шинэ газар, ангиллаар:", byCategory);
  console.log("Нэгтгэх жишээ:");
  for (const s of samples) console.log(`    ${s}`);
  console.log(`Хаагдсан байж болох, шалгуулах (нуухгүй): ${closedHits.length}`);
  for (const s of closedHits) console.log(`    ${s}`);
  if (LIST) {
    console.log("Шинэ газрууд:");
    for (const s of fresh.sort()) console.log(`    ${s}`);
  }
  console.log(APPLY ? "Санд бичсэн." : "Туршилт: санд юу ч бичээгүй (бичихэд IMPORT=apply).");
  await db.end();
}

main().catch((e) => {
  console.error("Foursquare import алдаа:", (e as Error).message);
  process.exit(1);
});
