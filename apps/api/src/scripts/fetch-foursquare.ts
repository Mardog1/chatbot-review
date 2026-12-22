// Foursquare Open Source Places-ийн УБ-ын мөрүүдийг Hugging Face-ээс татаж data/foursquare-ub.csv-д хадгална (decision 0029).
// Сард нэг удаа хөгжүүлэгч ажиллуулж, CSV-г commit хийнэ; санд бичихгүй. PC, production-д token шаардлагагүй:
// import-foursquare.js зөвхөн энэ CSV-г уншина.
// Ажиллуулах: HF_TOKEN=hf_... pnpm --filter api exec tsx src/scripts/fetch-foursquare.ts
//   HF_TOKEN              (Hugging Face "read" token; foursquare/fsq-os-places-ийн нөхцөлийг зөвшөөрсөн байх ёстой)
//   FOURSQUARE_RELEASE    (анхдагч: хамгийн сүүлийн release, жишээ 2026-12-17)
// Зөвхөн 2023 оноос хойш шинэчлэгдсэн, эсвэл хаагдсан гэж тэмдэглэсэн мөр. Email, хувийн газрын (privatevenue) мөр авахгүй.
// Лиценз: Apache-2.0, data/foursquare-NOTICE.txt-ийг хамт түгээнэ.
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { type AsyncBuffer, type FileMetaData, parquetMetadataAsync, parquetReadObjects } from "hyparquet";
import { compressors } from "hyparquet-compressors";
import { inUlaanbaatar, UB_BOUNDS } from "../modules/places/normalize.js";
import { FOURSQUARE_COLUMNS, MIN_REFRESHED } from "./foursquare-rules.js";

const HF = "https://huggingface.co";
const DATASET = "foursquare/fsq-os-places";
const OUT = join(import.meta.dirname, "..", "..", "data", "foursquare-ub.csv");
const PARALLEL = 8;
const headers: Record<string, string> = process.env.HF_TOKEN ? { authorization: `Bearer ${process.env.HF_TOKEN}` } : {};

async function request(url: string, extra: Record<string, string> = {}): Promise<Response> {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url, { headers: { ...headers, ...extra } });
      if (res.ok) return res;
      if (res.status < 500 && res.status !== 429) throw new Error(`HTTP ${res.status} (token, эрхээ шалгана уу)`);
      if (attempt >= 5) throw new Error(`HTTP ${res.status}`);
    } catch (e) {
      if (attempt >= 5 || (e as Error).message.startsWith("HTTP 4")) throw e;
    }
    await new Promise((r) => setTimeout(r, 1000 * 2 ** attempt));
  }
}

const tree = async (path: string) =>
  (await (await request(`${HF}/api/datasets/${DATASET}/tree/main/${path}`)).json()) as {
    type: string;
    path: string;
    size: number;
  }[];

const remoteFile = (path: string, size: number): AsyncBuffer => ({
  byteLength: size,
  slice: async (start, end) =>
    (
      await request(`${HF}/datasets/${DATASET}/resolve/main/${path}`, {
        range: `bytes=${start}-${(end ?? size) - 1}`,
      })
    ).arrayBuffer(),
});

/** Файл бүр дэлхийн нэг бүсийг хамардаг: статистикаар зөвхөн УБ-ыг хамарсан row group-ийг уншина. */
function matchingGroups(md: FileMetaData): { start: number; end: number }[] {
  const out: { start: number; end: number }[] = [];
  let start = 0;
  for (const rg of md.row_groups) {
    const stat = (name: string) =>
      rg.columns.find((c) => c.meta_data!.path_in_schema.join(".") === name)?.meta_data?.statistics;
    const lat = stat("latitude");
    const lng = stat("longitude");
    const rows = Number(rg.num_rows);
    if (
      !lat ||
      !lng ||
      (Number(lat.max_value) >= UB_BOUNDS.south &&
        Number(lat.min_value) <= UB_BOUNDS.north &&
        Number(lng.max_value) >= UB_BOUNDS.west &&
        Number(lng.min_value) <= UB_BOUNDS.east)
    )
      out.push({ start, end: start + rows });
    start += rows;
  }
  return out;
}

const cell = (v: unknown) => {
  const s = Array.isArray(v) ? v.join("|") : v instanceof Date ? v.toISOString().slice(0, 10) : String(v ?? "");
  const clean = s.replace(/\s+/g, " ").trim();
  return /[",]/.test(clean) ? `"${clean.replace(/"/g, '""')}"` : clean;
};

async function main() {
  const release =
    process.env.FOURSQUARE_RELEASE ??
    (await tree("release"))
      .map((x) => x.path.replace("release/dt=", ""))
      .sort()
      .at(-1)!;
  const files = (await tree(`release/dt=${release}/places/parquet`)).filter((f) => f.path.endsWith(".parquet"));
  console.log(`Foursquare OS Places ${release}: ${files.length} файл`);
  const rows: Record<string, unknown>[] = [];
  const queue = [...files];
  const worker = async () => {
    for (let f = queue.shift(); f; f = queue.shift()) {
      const file = remoteFile(f.path, f.size);
      const metadata = await parquetMetadataAsync(file);
      for (const g of matchingGroups(metadata)) {
        const part = await parquetReadObjects({
          file,
          metadata,
          compressors,
          rowStart: g.start,
          rowEnd: g.end,
          columns: [...FOURSQUARE_COLUMNS],
        });
        for (const r of part) {
          if (r.latitude == null || !inUlaanbaatar(Number(r.latitude), Number(r.longitude))) continue;
          if (((r.unresolved_flags as string[] | null) ?? []).includes("privatevenue")) continue;
          if (cell(r.date_refreshed) >= MIN_REFRESHED || cell(r.date_closed) >= MIN_REFRESHED) rows.push(r);
        }
      }
    }
  };
  await Promise.all(Array.from({ length: PARALLEL }, worker));
  if (!rows.length) throw new Error("УБ-ын мөр олдсонгүй");
  rows.sort((a, b) => (String(a.fsq_place_id) < String(b.fsq_place_id) ? -1 : 1));
  const lines = rows.map((r) => FOURSQUARE_COLUMNS.map((c) => cell(r[c])).join(","));
  await writeFile(OUT, `${[FOURSQUARE_COLUMNS.join(","), ...lines].join("\n")}\n`);
  console.log(`${OUT}: ${rows.length} мөр`);
}

main().catch((e) => {
  console.error("Foursquare татах алдаа:", (e as Error).message);
  process.exit(1);
});
