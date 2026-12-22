// Overture Maps Places-аас Улаанбаатарын газруудыг татаж өөрийн санд нэгтгэнэ (decision 0013).
// OSM-д байгаа газартай (нэр төстэй, 150 м дотор) таарвал түүнд холбож утас/вэб/хаягийг нөхнө, үгүй бол шинэ газар нэмнэ.
// Ажиллуулах (OSM import-ийн ДАРАА): docker compose exec api node dist/scripts/import-overture.js
//   OVERTURE_RELEASE=2026-12-16.0  (анхдагч: хамгийн сүүлийн release)
//   OVERTURE_MIN_CONFIDENCE=0.5    (Overture-ийн итгэлцүүр, бага нь ихэвчлэн онлайн хуудас, буруу байршил)
//   DRY_RUN=1                      (санд бичихгүй, тоог л хэвлэнэ)
//   DRY_RUN=1 DRY_RUN_CATEGORY=leisure (тухайн ангиллын газруудыг жагсаана)
//   LIST=1                         (Overture-ийн ангилал бүрийн тоо, жишээ нэр; санд бичихгүй)
//   CLEANUP=preview | apply        (өмнөх import-оор тусдаа орсон давхардал, шүүлтэд орохгүй болсон газрыг
//                                   preview: бүх өөрчлөлтийг transaction-д хийгээд буцаана, тоо/жишээг л хэвлэнэ;
//                                   apply: review-гүй бол устгаж нэгтгэнэ. Эзэмшигчийн зөвшөөрлөөр л apply.)
// Лиценз: Overture Places CDLA-Permissive-2.0. Апп-д "© Overture Maps Foundation" гэж дурдана.
// Сүлжээ: overturemaps-us-west-2.s3.us-west-2.amazonaws.com (нийтэд нээлттэй S3, түлхүүргүй) руу HTTPS range хүсэлт.

import { join } from "node:path";
import {
  type AsyncBuffer,
  asyncBufferFromUrl,
  type FileMetaData,
  parquetMetadataAsync,
  parquetReadObjects,
} from "hyparquet";
import { compressors } from "hyparquet-compressors";
import pg from "pg";
import { loadConfig } from "../config.js";
import { createDb, migrate } from "../db.js";
import { normalizeAddress, normalizeFacebook } from "../modules/places/normalize.js";
import { createPlacesService } from "../modules/places/service.js";
import { createReviewsService } from "../modules/reviews/service.js";
import {
  dedupeOverture,
  dropPiledPoints,
  formatPhone,
  keepRecord,
  type OvertureRecord,
  overtureCategory,
  overtureKind,
  safeWebsite,
} from "./overture-rules.js";

const BASE = process.env.OVERTURE_BASE_URL ?? "https://overturemaps-us-west-2.s3.us-west-2.amazonaws.com/";
// OSM import-той ижил хүрээ: south, west, north, east.
const [S, W, N, E] = (process.env.OSM_BBOX ?? "47.80,106.70,48.05,107.20").split(",").map(Number) as [
  number,
  number,
  number,
  number,
];
const MIN_CONF = Number(process.env.OVERTURE_MIN_CONFIDENCE ?? "0.5");
const DRY = process.env.DRY_RUN === "1";
const CLEANUP = (process.env.CLEANUP ?? "off") as "off" | "preview" | "apply";
if (!["off", "preview", "apply"].includes(CLEANUP)) throw new Error("CLEANUP нь preview эсвэл apply");
const ATTRIBUTION = "© Overture Maps Foundation (CDLA-Permissive-2.0)";

/** Overture S3 хааяа холболтоо таслана ("fetch failed", PC дээр 7-оос 4 удаа): 5 хүртэл удаа, хүлээлтээ нэмэгдүүлж давтана. */
async function retry<T>(what: string, fn: () => Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await fn();
    } catch (e) {
      if (attempt >= 5) throw new Error(`${what}: ${(e as Error).message}`);
      await new Promise((r) => setTimeout(r, 1000 * 2 ** attempt));
    }
  }
}

/** Range уншилт бүрийг давтах боломжтой болгоно. */
async function openParquet(url: string): Promise<AsyncBuffer> {
  const file = await retry("HEAD", () => asyncBufferFromUrl({ url }));
  return {
    byteLength: file.byteLength,
    slice: (start, end) => retry("range", async () => await file.slice(start, end)),
  };
}

async function listKeys(prefix: string, delimiter = ""): Promise<string[]> {
  const out: string[] = [];
  let token = "";
  for (;;) {
    const url = `${BASE}?list-type=2&prefix=${encodeURIComponent(prefix)}${delimiter ? `&delimiter=${delimiter}` : ""}${token ? `&continuation-token=${encodeURIComponent(token)}` : ""}`;
    const xml = await retry("S3 жагсаалт", async () => {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`Overture S3 жагсаалт ${res.status}`);
      return res.text();
    });
    const tag = delimiter ? /<Prefix>([^<]+)<\/Prefix>/g : /<Key>([^<]+)<\/Key>/g;
    for (const m of xml.matchAll(tag)) if (m[1] !== prefix) out.push(m[1]!);
    const next = /<NextContinuationToken>([^<]+)</.exec(xml);
    if (!next) return out;
    token = next[1]!;
  }
}

async function latestRelease(): Promise<string> {
  if (process.env.OVERTURE_RELEASE) return process.env.OVERTURE_RELEASE;
  const releases = (await listKeys("release/", "/")).map((p) => p.replace(/^release\/|\/$/g, "")).sort();
  if (!releases.length) throw new Error("Overture release олдсонгүй");
  return releases[releases.length - 1]!;
}

/** Row group бүрийн bbox статистикаар зөвхөн УБ-ыг хамарсан хэсгийг уншина (файл бүр ~800 MB, бид хэдэн MB л татна). */
function matchingGroups(md: FileMetaData): { start: number; end: number }[] {
  const cols = md.row_groups[0]!.columns.map((c) => c.meta_data!.path_in_schema.join("."));
  const ix = (n: string) => cols.indexOf(n);
  const out: { start: number; end: number }[] = [];
  let start = 0;
  for (const rg of md.row_groups) {
    const rows = Number(rg.num_rows);
    const st = (n: string) => rg.columns[ix(n)]!.meta_data!.statistics!;
    const xmin = Number(st("bbox.xmin").min_value);
    const xmax = Number(st("bbox.xmax").max_value);
    const ymin = Number(st("bbox.ymin").min_value);
    const ymax = Number(st("bbox.ymax").max_value);
    if (xmax >= W && xmin <= E && ymax >= S && ymin <= N) out.push({ start, end: start + rows });
    start += rows;
  }
  return out;
}

type Raw = {
  id: string;
  confidence: number;
  names?: { primary?: string } | null;
  basic_category?: string | null;
  taxonomy?: { hierarchy?: string[] | null } | null;
  addresses?: { freeform?: string | null }[] | null;
  phones?: string[] | null;
  websites?: string[] | null;
  socials?: string[] | null;
  operating_status?: string | null;
  bbox: { xmin: number; ymin: number };
};

function toRecord(r: Raw): OvertureRecord | null {
  const name = r.names?.primary?.trim();
  if (!name) return null;
  const address = r.addresses?.[0]?.freeform?.replace(/\s+/g, " ").trim() || null;
  return {
    id: r.id,
    name,
    basicCategory: r.basic_category ?? null,
    hierarchy: r.taxonomy?.hierarchy ?? [],
    confidence: Number(r.confidence ?? 0),
    lat: Number(r.bbox.ymin),
    lng: Number(r.bbox.xmin),
    address: normalizeAddress(address),
    phone: formatPhone(r.phones?.[0] ?? null),
    website: safeWebsite(r.websites?.[0] ?? null),
    facebook: (r.socials ?? []).map(normalizeFacebook).find(Boolean) ?? null,
    closed: r.operating_status === "permanently_closed" || r.operating_status === "temporarily_closed",
  };
}

async function main() {
  const release = await latestRelease();
  console.log(`Overture ${release}, хүрээ ${S},${W},${N},${E}, итгэлцүүр ≥ ${MIN_CONF}`);
  const keys = (await listKeys(`release/${release}/theme=places/type=place/`)).filter((k) => k.endsWith(".parquet"));
  const raw: OvertureRecord[] = [];
  for (const key of keys) {
    const file = await openParquet(BASE + key);
    const md = await retry("metadata", () => parquetMetadataAsync(file));
    for (const g of matchingGroups(md)) {
      const rows = (await retry("row group", () =>
        parquetReadObjects({
          file,
          metadata: md,
          compressors,
          rowStart: g.start,
          rowEnd: g.end,
          columns: [
            "id",
            "confidence",
            "names",
            "basic_category",
            "taxonomy",
            "addresses",
            "phones",
            "websites",
            "socials",
            "operating_status",
            "bbox",
          ],
        }),
      )) as Raw[];
      for (const r of rows) {
        if (r.bbox.xmin < W || r.bbox.xmin > E || r.bbox.ymin < S || r.bbox.ymin > N) continue;
        const rec = toRecord(r);
        if (rec) raw.push(rec);
      }
    }
  }
  console.log(`Хүрээнд: ${raw.length}`);

  const kept = raw.filter((r) => keepRecord(r, MIN_CONF));
  // LIST=1: Overture-ийн ангилал (basic_category) бүрийн тоо, жишээ нэр (шинэ ангилал нэмэхэд), санд бичихгүй.
  if (process.env.LIST === "1") {
    const by = new Map<string, string[]>();
    for (const r of kept) by.set(r.basicCategory ?? "-", [...(by.get(r.basicCategory ?? "-") ?? []), r.name]);
    for (const [k, v] of [...by].sort((a, b) => b[1].length - a[1].length))
      console.log(`${k}\t${v.length}\t${v.slice(0, 4).join(" | ")}`);
    return;
  }
  const located = dropPiledPoints(kept);
  const categorized = located.map((r) => ({ ...r, category: overtureCategory(r) })).filter((r) => r.category);
  const unique = dedupeOverture(categorized);
  console.log(
    `Итгэлцүүр/онлайн шүүлтийн дараа ${kept.length}, нэг цэгт овоорсныг хассаны дараа ${located.length}, ангилалд орсон ${categorized.length}, давхардалгүй ${unique.length}`,
  );
  if (DRY) {
    const byCat: Record<string, number> = {};
    for (const r of unique) byCat[r.category!] = (byCat[r.category!] ?? 0) + 1;
    console.log("DRY_RUN, ангиллаар:", byCat);
    // DRY_RUN_CATEGORY=leisure: тухайн ангилалд орсон газрын нэр, kind-ийг жагсаана (дүрэм шалгахад).
    const only = process.env.DRY_RUN_CATEGORY;
    if (only)
      for (const r of unique.filter((x) => x.category === only))
        console.log(`  ${r.name}\t${overtureKind(r) ?? "-"}\t${r.basicCategory ?? "-"}`);
    return;
  }

  const config = loadConfig();
  // preview: нэг холболт дээр transaction эхлүүлж, төгсгөлд ROLLBACK (санд юу ч үлдэхгүй).
  const db =
    CLEANUP === "preview"
      ? new pg.Pool({ connectionString: config.DATABASE_URL, max: 1, idleTimeoutMillis: 0 })
      : createDb(config.DATABASE_URL);
  await migrate(db, join(import.meta.dirname, "..", "..", "migrations"));
  const places = createPlacesService(db);
  const reviews = createReviewsService(db, { displayName: async () => null });
  const canRemove = async (id: string) => !(await reviews.stats([id])).has(id);
  const runStart = new Date((await db.query<{ now: Date }>("SELECT now() AS now")).rows[0]!.now);
  if (CLEANUP === "preview") await db.query("BEGIN");
  let relinked = 0;
  const relinkedNames: string[] = [];
  let merged = 0;
  let added = 0;
  let updated = 0;
  const byCat: Record<string, number> = {};
  for (const r of unique) {
    const res = await places.mergeExternal(
      {
        source: "overture",
        sourceId: r.id,
        name: r.name,
        category: r.category!,
        lat: r.lat,
        lng: r.lng,
        address: r.address,
        attribution: ATTRIBUTION,
        kind: overtureKind(r),
        phone: r.phone,
        website: r.website,
        confidence: r.confidence,
        facebook: r.facebook,
        license: "CDLA-Permissive-2.0",
      },
      { cleanup: CLEANUP, canRemove },
    );
    if (res.relinked) {
      relinked++;
      relinkedNames.push(`${r.name} → ${res.id}`);
    }
    if (res.merged) merged++;
    else if (res.isNew) {
      added++;
      byCat[r.category!] = (byCat[r.category!] ?? 0) + 1;
    } else updated++;
  }
  console.log(
    `Өмнөх газартай нэгтгэсэн: ${merged}, шинээр нэмсэн: ${added}, өмнөх import-оос шинэчилсэн: ${updated}`,
    byCat,
  );
  if (CLEANUP !== "off") {
    const stale = await places.pruneStale("overture", runStart, canRemove, true);
    // Эзэмшигч яг эдгээр нэрийг батлах тул бүтэн жагсаалтыг хэвлэнэ.
    console.log(
      `Цэвэрлэгээ (${CLEANUP}): давхардлыг нэгтгэсэн ${relinked}, шүүлтэд орохгүй болсон газар ${stale.count}`,
    );
    console.log("Нэгтгэх давхардал (Overture нэр → үлдэх газрын id):");
    for (const n of relinkedNames) console.log(`  ${n}`);
    console.log("Устгах газар:");
    for (const n of stale.sample) console.log(`  ${n}`);
  }
  if (CLEANUP === "preview") {
    await db.query("ROLLBACK");
    console.log("preview: бүх өөрчлөлтийг буцаасан, сан өөрчлөгдөөгүй.");
  }
  await db.end();
}

main().catch((e) => {
  console.error("Overture import алдаа:", (e as Error).message);
  process.exit(1);
});
