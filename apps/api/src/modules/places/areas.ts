import { UB_DISTRICTS } from "../../data/ub-landmarks.js";
import type { Db } from "../../db.js";
import { isGenericPlaceName, placeKey } from "../../lexicon/location.js";
import { skeleton } from "../../lexicon/normalize.js";

// Хэрэглэгчийн бичсэн газрын нэрээр (хороолол, зах, буудал, том дэлгүүр) байршил олох.
// Нэрсийг санах ойд хадгална (УБ-д хэдэн арван мянга, хэдэн MB). 10 минут тутам эсвэл шинэ нэр нэмэхэд шинэчилнэ.

export interface AreaInput {
  source: string;
  sourceId: string;
  name: string;
  kind: string;
  lat: number;
  lng: number;
  /** Харуулах нэр (өөр бичлэгүүдэд). */
  label?: string | null;
}

export interface AreaHit {
  label: string;
  lat: number;
  lng: number;
  /** Дүүрэг: хэт том, илүү нарийн газар асууна. */
  district?: boolean;
}

interface Entry {
  name: string;
  label?: string | null;
  kind: string;
  lat: number;
  lng: number;
  /** Дүүрэг = 4, гараар хянасан түгээмэл нэр (curated) = 3, OSM хороолол/зах/буудал = 2, энгийн газар = 1. Нэг нэр давхцвал ахлахыг сонгоно. */
  weight: number;
}

// Нэрийн төгсгөлийн ерөнхий үгс: "Хархорин зах" → "harhorin" гэж бичсэн ч таарна.
// Нэрийн эхний ерөнхий үгс: "Улсын их дэлгүүр" → "их дэлгүүр", "Монгол улсын цирк" → "цирк".
const GENERIC_HEAD = [
  "mongol",
  "mongolin",
  "ulsin",
  "ulaanbaatar",
  "ulaanbaatarin",
  "ub",
  "niislel",
  "niisleliin",
  "hotin",
]; // skeleton: "ы" → "i"
const GENERIC_TAIL = [
  "zah",
  "tuv",
  "hudaldaani",
  "delguur",
  "buudal",
  "avtobusni",
  "market",
  "mall",
  "plaza",
  "center",
  "tsentr",
];
// Тийн ялгалын нөхцөл (skeleton): зөвхөн эдгээрийг таслана ("хороололд" → "хороолол", харин "хороо" биш).
const CASE_ENDINGS = new Set([
  "d",
  "t",
  "nd",
  "ad",
  "ed",
  "od",
  "ud",
  "iin",
  "in",
  "ii",
  "giin",
  "nii",
  "niid",
  "aas",
  "ees",
  "oos",
  "naas",
  "nees",
  "noos",
  "ruu",
  "luu",
  "tai",
  "toi",
  "tei",
  "iig",
  "g",
  "ig",
  "aa",
  "ee",
  "oo",
  "iinh",
  "ad",
  "ond",
  "and",
  "end",
]);
const MAX_SUFFIX = 4;
const CLUSTER_M = 1500;
const UB_CENTER = { lat: 47.9186, lng: 106.9177 };

function distM(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const r = (d: number) => (d * Math.PI) / 180;
  const h =
    Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lng - a.lng) / 2) ** 2;
  return 6371000 * 2 * Math.asin(Math.sqrt(h));
}

function direction(p: { lat: number; lng: number }): string {
  const dy = p.lat - UB_CENTER.lat;
  const dx = (p.lng - UB_CENTER.lng) * Math.cos((UB_CENTER.lat * Math.PI) / 180);
  const km = distM(UB_CENTER, p) / 1000;
  if (km < 1) return "хотын төвд";
  const side = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "зүүн" : "баруун") : dy > 0 ? "хойд" : "урд";
  return `төвөөс ${side} тийш ${km.toFixed(km < 10 ? 1 : 0)} км`;
}

/** Буудлын нэрийн нэмэлтийг хасна: "Сансар /тунель/" → "Сансар", "Толгойт-1" → "Толгойт", "Х (хойд)" → "Х". */
export function cleanName(name: string): string {
  return name
    .replace(/\/[^/]*\/?/g, " ")
    .replace(/\([^)]*\)?/g, " ")
    .replace(/[-\s]\d+$/, "")
    .replace(/\s+/g, " ")
    .trim();
}

function keysOf(name: string): string[] {
  const keys = new Set<string>();
  for (const n of new Set([name, cleanName(name)])) {
    if (!n) continue;
    const ws = skeleton(n).split(" ").filter(Boolean);
    keys.add(placeKey(n));
    const head = [...ws];
    while (head.length > 1 && GENERIC_HEAD.includes(head[0]!)) head.shift();
    keys.add(placeKey(head.join(" ")));
    const tail = [...head];
    while (tail.length > 1 && GENERIC_TAIL.includes(tail[tail.length - 1]!)) tail.pop();
    const alias = placeKey(tail.join(" "));
    if (alias.length >= 4) keys.add(alias);
  }
  return [...keys].filter((k) => k.length >= 3 || /\d/.test(k));
}

const CYRILLIC = /[а-яөүё]/i;
/** Харуулах нэр: кирилл, OSM-ийн "3ах" шиг алдаатай (тоо+үсэг наалдсан) биш нэрийг илүүд үзнэ. */
function displayRank(n: string): number {
  return (CYRILLIC.test(n) ? 2 : 0) + (/\d[а-яөүё]/i.test(n) ? -1 : 0) + (/[\u1800-\u18AF]/.test(n) ? -3 : 0);
}
function bestName(names: string[]): string {
  return [...names].sort((a, b) => displayRank(b) - displayRank(a))[0]!;
}

export function createAreasService(db: Db) {
  let index = new Map<string, Entry[]>();
  let named: Entry[] = []; // зөвхөн хороолол/зах/буудал (хамгийн ойрын нэрийг олоход)
  let loadedAt = 0;
  let loading: Promise<void> | null = null;
  let generation = 0; // invalidate() бүрт нэмэгдэнэ: ачаалж байх үед нэр нэмэгдвэл хуучин хуулбарыг "шинэ" гэж үзэхгүй

  async function load() {
    const gen = generation;
    const [areas, places] = await Promise.all([
      db.query<{ name: string; label: string | null; kind: string; lat: number; lng: number; source: string }>(
        "SELECT name, label, kind, lat, lng, source FROM places.areas",
      ),
      db.query<{ name: string; lat: number; lng: number }>("SELECT name, lat, lng FROM places.places"),
    ]);
    const next = new Map<string, Entry[]>();
    const add = (e: Entry) => {
      for (const k of keysOf(e.name)) {
        if (k.length < 4 && e.weight < 2) continue; // богино нэртэй дэлгүүр/кафе андуурал үүсгэнэ
        const list = next.get(k);
        if (list) list.push(e);
        else next.set(k, [e]);
      }
    };
    for (const d of UB_DISTRICTS) add({ name: d, kind: "district", ...UB_CENTER, weight: 4 });
    for (const r of areas.rows)
      add({
        name: r.name,
        label: r.label,
        kind: r.kind,
        lat: r.lat,
        lng: r.lng,
        weight: r.source === "curated" || r.kind === "curated" ? 3 : 2,
      });
    // Нэр нь ерөнхий үг л бол ("Зоогийн газрууд", "Кафе") байршлын тэмдэг болгохгүй (INCIDENTS 2026-12-20).
    for (const r of places.rows) if (!isGenericPlaceName(r.name)) add({ ...r, kind: "place", weight: 1 });
    index = next;
    if (gen !== generation) return; // ачаалах хооронд өөрчлөгдсөн: loadedAt-ийг 0 хэвээр үлдээж дахин ачаална
    named = areas.rows.map((r) => ({
      name: r.name,
      label: r.label,
      kind: r.kind,
      lat: r.lat,
      lng: r.lng,
      weight: r.source === "curated" || r.kind === "curated" ? 3 : 2,
    }));
    loadedAt = Date.now();
  }

  async function ensure() {
    while (Date.now() - loadedAt >= 10 * 60_000) {
      loading ??= load().finally(() => (loading = null));
      await loading;
    }
  }

  return {
    async upsert(a: AreaInput): Promise<void> {
      await db.query(
        `INSERT INTO places.areas (source, source_id, name, kind, lat, lng, label) VALUES ($1,$2,$3,$4,$5,$6,$7)
         ON CONFLICT (source, source_id) DO UPDATE
           SET name = EXCLUDED.name, kind = EXCLUDED.kind, lat = EXCLUDED.lat, lng = EXCLUDED.lng, label = EXCLUDED.label, updated_at = now()`,
        [a.source, a.sourceId, a.name, a.kind, a.lat, a.lng, a.label ?? null],
      );
    },

    /** Цэгт хамгийн ойрын байршлын нэр (2 км дотор). Хороолол/зах-ыг автобусны буудлаас илүүд үзнэ. */
    async nearest(p: { lat: number; lng: number }): Promise<{ name: string; distanceM: number } | null> {
      await ensure();
      let best: { name: string; distanceM: number; score: number } | null = null;
      for (const e of named) {
        if (Math.abs(e.lat - p.lat) > 0.02 || Math.abs(e.lng - p.lng) > 0.03) continue;
        const d = distM(p, e);
        if (d > 2000) continue;
        // Түгээмэл нэр 600 м, хороолол/зах 300 м-ийн давуу талтай (буудлын нэрээс илүү танигдана). Алдаатай/латин нэрийг хойш тавина.
        const score = d - (e.weight === 3 ? 600 : e.kind === "bus_stop" ? 0 : 300) - displayRank(e.name) * 150;
        if (!best || score < best.score)
          best = { name: e.label ?? (cleanName(e.name) || e.name), distanceM: Math.round(d), score };
      }
      return best && { name: best.name, distanceM: best.distanceM };
    },

    /** E2E: өмнөх ажиллуулалтаас үлдсэн туршилтын нэрсийг (source='test') цэвэрлэнэ. */
    async removeTest(): Promise<number> {
      const r = await db.query("DELETE FROM places.areas WHERE source = 'test'");
      return r.rowCount ?? 0;
    },

    /** Дараагийн хайлтад санах ойг шинэчилнэ. */
    invalidate() {
      generation++;
      loadedAt = 0;
    },

    /**
     * Үгсийн дарааллуудаас (урт нь эхэндээ) эхний таарсныг олно.
     * Буцаах: байршлын бүлгүүд (1.5 км дотор нэг бүлэг). 1 бол тодорхой, олон бол хэрэглэгчээс асууна.
     */
    async resolve(
      spans: { key: string; from: number; to: number }[],
    ): Promise<{ hits: AreaHit[]; span: { from: number; to: number } } | null> {
      await ensure();
      for (const span of spans) {
        let found: Entry[] = [];
        for (let cut = 0; cut <= MAX_SUFFIX && span.key.length - cut >= 3; cut++) {
          if (cut && !CASE_ENDINGS.has(span.key.slice(span.key.length - cut))) continue;
          const list = index.get(span.key.slice(0, span.key.length - cut));
          if (list) {
            found = list;
            break;
          }
        }
        if (!found.length) continue;
        // Хороолол/зах/буудал байвал энгийн газрыг хасна.
        const best = Math.max(...found.map((e) => e.weight));
        const top = found.filter((e) => e.weight === best);
        if (best === 4) return { hits: [{ label: top[0]!.name, ...UB_CENTER, district: true }], span };
        const clusters: Entry[][] = [];
        for (const e of top) {
          const c = clusters.find((cl) => distM(cl[0]!, e) <= CLUSTER_M);
          if (c) c.push(e);
          else clusters.push([e]);
        }
        clusters.sort((a, b) => b.length - a.length);
        const label = (c: Entry[]) =>
          c.find((e) => e.label)?.label ?? (cleanName(bestName(c.map((e) => e.name))) || c[0]!.name);
        const names = clusters.map(label);
        const hits = clusters.slice(0, 5).map((c) => {
          const lat = c.reduce((s, e) => s + e.lat, 0) / c.length;
          const lng = c.reduce((s, e) => s + e.lng, 0) / c.length;
          const name = label(c);
          // Ижил нэртэй хэд байвал чиглэлээр ялгана.
          const dup = names.filter((n) => n === name).length > 1;
          return { label: dup ? `${name} (${direction({ lat, lng })})` : name, lat, lng };
        });
        return { hits, span };
      }
      return null;
    },
  };
}

export type AreasService = ReturnType<typeof createAreasService>;
