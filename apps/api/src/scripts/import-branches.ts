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
import { createDb, type Db, migrate } from "../db.js";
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
  }

  const config = loadConfig();
  const db = createDb(config.DATABASE_URL);
  if (!DRY) await migrate(db, join(import.meta.dirname, "..", "..", "migrations"));
  const places = createPlacesService(db);
  const plan = await planMerges(places, clean);
  if (DRY) await report(db, clean, plan);
  else {
    const out = { merged: 0, added: 0, updated: 0 };
    for (const [i, r] of clean.entries()) {
      const res = await places.mergeExternal(r, { target: plan.targets[i] });
      if (res.merged) out.merged++;
      else if (res.isNew) out.added++;
      else out.updated++;
    }
    for (const d of plan.dupes)
      await places.queueMergeCandidate(
        d.placeId,
        d.targetId,
        70,
        `брэнд: нэг салбарын ${Math.round(d.dist)} м дахь давхар мөр`,
      );
    const pending = await places.mergeCandidates({ limit: 500 });
    console.log(
      `Одоо байгаа газартай нэгтгэсэн: ${out.merged}, шинээр нэмсэн: ${out.added}, шинэчилсэн: ${out.updated}`,
    );
    console.log(
      `Шалгах дараалалд байгаа эргэлзээтэй давхардал: ${pending.length} (node dist/scripts/review-merges.js)`,
    );
  }
  await db.end();
}

type Places = ReturnType<typeof createPlacesService>;
interface Plan {
  /** Мөр бүрт: оноосон газар, null = шинэ, undefined = өмнө орсон (known). */
  targets: (string | null | undefined)[];
  known: boolean[];
  /** Салбарт оноогдоогүй ч 100 м дотор байгаа ижил брэндийн газар: сангийн хуучин давхардал, эзэмшигч шалгана. */
  dupes: { placeId: string; targetId: string; dist: number }[];
}

/**
 * Нэг газарт нэг салбар, ойр нь түрүүлнэ (decision 0018): бүх (салбар, газар) хосыг зайгаар эрэмбэлж шунахайгаар ононо.
 * Мөр мөрөөр хийвэл эхэнд ирсэн салбар өөр салбарын газрыг булааж, нөгөө нь давхардал болж үлддэг байв.
 */
export async function planMerges(places: Pick<Places, "mergeOptions">, rows: PlaceInput[]): Promise<Plan> {
  const opts = [];
  for (const r of rows) opts.push(await places.mergeOptions(r));
  const pairs = opts.flatMap((o, i) => (o.known ? [] : o.options.map((c) => ({ i, ...c }))));
  pairs.sort((a, b) => a.dist - b.dist);
  const targets: (string | null | undefined)[] = opts.map((o) => (o.known ? undefined : null));
  const taken = new Set(opts.flatMap((o) => (o.known ? [o.known] : [])));
  for (const p of pairs) {
    if (targets[p.i] || taken.has(p.id)) continue;
    targets[p.i] = p.id;
    taken.add(p.id);
  }
  const dupes: Plan["dupes"] = [];
  const seen = new Set<string>();
  for (const [i, o] of opts.entries()) {
    const t = targets[i];
    if (!t) continue;
    for (const c of o.options)
      if (c.id !== t && c.dist <= 100 && !taken.has(c.id) && !seen.has(c.id)) {
        seen.add(c.id);
        dupes.push({ placeId: c.id, targetId: t, dist: c.dist });
      }
  }
  return { targets, known: opts.map((o) => !!o.known), dupes };
}

/** DRY_RUN: санд бичихгүйгээр брэнд бүрээр хэд нь нэгтгэгдэх, хэд нь шинэ, хуучин давхардлыг хэвлэнэ. */
async function report(db: Db, rows: PlaceInput[], plan: Plan) {
  const nameOf = async (id: string) =>
    (await db.query<{ name: string }>("SELECT name FROM places.places WHERE id = $1", [id])).rows[0]?.name;
  const by = new Map<string, { known: number; match: number; new: number; sample: string[] }>();
  for (const [i, r] of rows.entries()) {
    const b = by.get(r.source) ?? { known: 0, match: 0, new: 0, sample: [] };
    const t = plan.targets[i];
    if (plan.known[i]) b.known++;
    else if (t) {
      b.match++;
      if (b.sample.length < 3) b.sample.push(`${r.name} → ${await nameOf(t)}`);
    } else b.new++;
    by.set(r.source, b);
  }
  const sum = { known: 0, match: 0, new: 0 };
  for (const [src, b] of by) {
    console.log(`${src}: өмнө орсон ${b.known}, нэгтгэгдэх ${b.match}, шинэ ${b.new}`);
    for (const s of b.sample) console.log(`    ${s}`);
    sum.known += b.known;
    sum.match += b.match;
    sum.new += b.new;
  }
  console.log(`Нийт (DRY_RUN, санд бичээгүй): өмнө орсон ${sum.known}, нэгтгэгдэх ${sum.match}, шинэ ${sum.new}`);
  console.log(`Сангийн хуучин давхардал (шалгах дараалалд орно): ${plan.dupes.length}`);
  for (const d of plan.dupes.slice(0, 10))
    console.log(`    ${await nameOf(d.placeId)} ≈ ${await nameOf(d.targetId)} (${Math.round(d.dist)} м)`);
}

if (process.argv[1]?.endsWith("import-branches.js") || process.argv[1]?.endsWith("import-branches.ts")) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
