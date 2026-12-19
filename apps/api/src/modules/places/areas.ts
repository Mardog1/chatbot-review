import type { Db } from "../../db.js";
import { placeKey } from "../../lexicon/location.js";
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
}

export interface AreaHit {
  label: string;
  lat: number;
  lng: number;
}

interface Entry {
  name: string;
  kind: string;
  lat: number;
  lng: number;
  /** Хороолол/зах/буудал = 2, энгийн газар (дэлгүүр, кафе) = 1. Нэг нэр давхцвал ахлахыг сонгоно. */
  weight: number;
}

// Нэрийн төгсгөлийн ерөнхий үгс: "Хархорин зах" → "harhorin" гэж бичсэн ч таарна.
const GENERIC_TAIL = ["zah", "tuv", "hudaldaany", "delguur", "buudal", "avtobusny", "market", "mall", "plaza", "center", "tsentr"];
// Тийн ялгалын нөхцөл ("...д", "...ийн", "...аас") хэдэн үсэг хүртэл зөвшөөрөх.
const MAX_SUFFIX = 4;
const CLUSTER_M = 1500;
const UB_CENTER = { lat: 47.9186, lng: 106.9177 };

function distM(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const r = (d: number) => (d * Math.PI) / 180;
  const h = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lng - a.lng) / 2) ** 2;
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

function keysOf(name: string): string[] {
  const key = placeKey(name);
  const keys = [key];
  const ws = skeleton(name).split(" ");
  while (ws.length > 1 && GENERIC_TAIL.includes(ws[ws.length - 1]!)) ws.pop();
  const alias = placeKey(ws.join(" "));
  if (alias !== key && alias.length >= 4) keys.push(alias);
  return keys.filter((k) => k.length >= 3 || /\d/.test(k));
}

export function createAreasService(db: Db) {
  let index = new Map<string, Entry[]>();
  let named: Entry[] = []; // зөвхөн хороолол/зах/буудал (хамгийн ойрын нэрийг олоход)
  let loadedAt = 0;
  let loading: Promise<void> | null = null;

  async function load() {
    const [areas, places] = await Promise.all([
      db.query<{ name: string; kind: string; lat: number; lng: number }>("SELECT name, kind, lat, lng FROM places.areas"),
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
    for (const r of areas.rows) add({ ...r, weight: 2 });
    for (const r of places.rows) add({ ...r, kind: "place", weight: 1 });
    index = next;
    named = areas.rows.map((r) => ({ ...r, weight: 2 }));
    loadedAt = Date.now();
  }

  async function ensure() {
    if (Date.now() - loadedAt < 10 * 60_000) return;
    loading ??= load().finally(() => (loading = null));
    await loading;
  }

  return {
    async upsert(a: AreaInput): Promise<void> {
      await db.query(
        `INSERT INTO places.areas (source, source_id, name, kind, lat, lng) VALUES ($1,$2,$3,$4,$5,$6)
         ON CONFLICT (source, source_id) DO UPDATE
           SET name = EXCLUDED.name, kind = EXCLUDED.kind, lat = EXCLUDED.lat, lng = EXCLUDED.lng, updated_at = now()`,
        [a.source, a.sourceId, a.name, a.kind, a.lat, a.lng],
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
        // Хороолол, зах, том газар нь 300 м-ийн давуу талтай (буудлын нэрээс илүү танигдана).
        const score = d - (e.kind === "bus_stop" ? 0 : 300);
        if (!best || score < best.score) best = { name: e.name, distanceM: Math.round(d), score };
      }
      return best && { name: best.name, distanceM: best.distanceM };
    },

    /** Дараагийн хайлтад санах ойг шинэчилнэ. */
    invalidate() {
      loadedAt = 0;
    },

    /**
     * Үгсийн дарааллуудаас (урт нь эхэндээ) эхний таарсныг олно.
     * Буцаах: байршлын бүлгүүд (1.5 км дотор нэг бүлэг). 1 бол тодорхой, олон бол хэрэглэгчээс асууна.
     */
    async resolve(spans: { key: string; from: number; to: number }[]): Promise<{ hits: AreaHit[]; span: { from: number; to: number } } | null> {
      await ensure();
      for (const span of spans) {
        let found: Entry[] = [];
        for (let cut = 0; cut <= MAX_SUFFIX && span.key.length - cut >= 3; cut++) {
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
        const clusters: Entry[][] = [];
        for (const e of top) {
          const c = clusters.find((cl) => distM(cl[0]!, e) <= CLUSTER_M);
          if (c) c.push(e);
          else clusters.push([e]);
        }
        clusters.sort((a, b) => b.length - a.length);
        const names = clusters.map((c) => c[0]!.name);
        const hits = clusters.slice(0, 5).map((c) => {
          const lat = c.reduce((s, e) => s + e.lat, 0) / c.length;
          const lng = c.reduce((s, e) => s + e.lng, 0) / c.length;
          const name = c[0]!.name;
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
