import type { Db } from "../../db.js";
import { distanceM, type Point } from "../../geo.js";
import { skeleton } from "../../lexicon/normalize.js";
import { VISIBLE_SQL } from "./service.js";

const TTL_MS = 5 * 60_000;
interface Entry extends Point {
  id: string;
  key: string;
}

/**
 * Хайлтын түлхүүр: skeleton дээр нэмээд хүмүүс янз бүрээр бичдэг ялгааг арилгана. Давхар үсэг ("turshiltiin" =
 * "Туршилтын"), "y" = "i", "c" = "ц". Тоо хэвээр ("11-р" ≠ "1-р").
 */
export const searchKey = (s: string) =>
  skeleton(s)
    .replace(/c(?!h)/g, "ts")
    .replace(/y/g, "i")
    .replace(/([a-z])\1+/g, "$1");

/** Хайлтад таарах зэрэг: 0 нэрийн эхлэл, 1 үгийн эхлэл, 2 дунд хэсэг, null таараагүй. */
export function matchRank(key: string, query: string): 0 | 1 | 2 | null {
  if (key.startsWith(query)) return 0;
  if (key.includes(` ${query}`)) return 1;
  return key.includes(query) ? 2 : null;
}

/**
 * Газрыг нэрээр нь олох (Community-д газар сонгох). Кирилл, латин бичлэгийг ижил үзэхийн тулд
 * нэрсийн түлхүүрийг санах ойд хадгална (~11 мянган газар, 5 минут тутам шинэчилнэ).
 */
export function createNameSearch(db: Db) {
  let loadedAt = 0;
  let entries: Promise<Entry[]> | null = null;
  const load = async (): Promise<Entry[]> => {
    const r = await db.query<Point & { id: string; name: string }>(
      `SELECT id, name, lat, lng FROM places.places WHERE ${VISIBLE_SQL}`,
    );
    return r.rows.map(({ name, ...rest }) => ({ ...rest, key: searchKey(name) }));
  };
  const current = () => {
    if (!entries || Date.now() - loadedAt > TTL_MS) {
      loadedAt = Date.now();
      const loading = load();
      entries = loading;
      // Уншиж чадаагүй бол дараагийн хүсэлт дахин оролдоно.
      loading.catch(() => {
        if (entries === loading) entries = null;
      });
    }
    return entries;
  };
  return {
    /** Таарсан газрын id-ууд: таарцын зэрэг, дараа нь ойр зайгаар. */
    async search(text: string, near: Point, limit: number): Promise<{ id: string; distanceM: number }[]> {
      const q = searchKey(text);
      if (!q) return [];
      return (await current())
        .flatMap((e) => {
          const rank = matchRank(e.key, q);
          return rank === null ? [] : [{ id: e.id, rank, distanceM: Math.round(distanceM(near, e)) }];
        })
        .sort((a, b) => a.rank - b.rank || a.distanceM - b.distanceM)
        .slice(0, limit)
        .map(({ id, distanceM }) => ({ id, distanceM }));
    },
    invalidate() {
      entries = null;
    },
  };
}

export type NameSearch = ReturnType<typeof createNameSearch>;
