import type { Db } from "../../db.js";

export const CATEGORIES = ["food", "cafe", "fuel", "beauty", "cinema", "shop", "pharmacy", "gym", "bar", "health", "auto", "bank", "service"] as const;
export type Category = (typeof CATEGORIES)[number];

export interface Place {
  id: string;
  name: string;
  category: Category;
  lat: number;
  lng: number;
  address: string | null;
  attribution: string | null;
  distanceM?: number;
}

export interface PlaceInput {
  source: string;
  sourceId: string;
  name: string;
  category: Category;
  lat: number;
  lng: number;
  address?: string | null;
  attribution?: string | null;
  /** OSM tag-ийн утга (dentist, car_wash ...). */
  kind?: string | null;
}

interface Row {
  id: string;
  name: string;
  category: Category;
  lat: number;
  lng: number;
  address: string | null;
  attribution: string | null;
  distance_m?: number | null;
}

const toPlace = (r: Row): Place => ({
  id: r.id,
  name: r.name,
  category: r.category,
  lat: r.lat,
  lng: r.lng,
  address: r.address,
  attribution: r.attribution,
  ...(r.distance_m != null ? { distanceM: Math.round(r.distance_m) } : {}),
});

// Haversine (метр). ~300 хэрэглэгч, UB-ийн хэдэн мянган газарт PostGIS шаардлагагүй;
// өсвөл PostGIS + GiST индекс рүү шилжинэ (0006).
const DIST = `6371000 * 2 * asin(sqrt(power(sin(radians(lat - $1) / 2), 2) + cos(radians($1)) * cos(radians(lat)) * power(sin(radians(lng - $2) / 2), 2)))`;

/** OSM-д нэг газар цэг ба барилга хэлбэрээр давхар бүртгэгддэг: ижил нэртэй, ~200 м доторх нэгийг нь үлдээнэ. */
const dedupe = (list: Place[]) =>
  list.filter((p, i) => !list.slice(0, i).some((q) => q.name.trim().toLowerCase() === p.name.trim().toLowerCase() && Math.abs(q.lat - p.lat) < 0.0018 && Math.abs(q.lng - p.lng) < 0.0027));

/** LIKE-д тусгай тэмдэгтүүдийг хасна. */
const likeSafe = (s: string) => [...s.toLowerCase()].filter((c) => c !== "%" && c !== "_" && c !== "\\").join("");

export function createPlacesService(db: Db) {
  return {
    async upsert(p: PlaceInput): Promise<string> {
      const r = await db.query<{ id: string }>(
        `INSERT INTO places.places (source, source_id, name, category, lat, lng, address, attribution, kind)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
         ON CONFLICT (source, source_id) DO UPDATE
           SET name = EXCLUDED.name, category = EXCLUDED.category, lat = EXCLUDED.lat, lng = EXCLUDED.lng,
               address = EXCLUDED.address, attribution = EXCLUDED.attribution, kind = EXCLUDED.kind, updated_at = now()
         RETURNING id`,
        [p.source, p.sourceId, p.name, p.category, p.lat, p.lng, p.address ?? null, p.attribution ?? null, p.kind ?? null],
      );
      return r.rows[0]!.id;
    },

    async get(id: string): Promise<Place | null> {
      const r = await db.query<Row>("SELECT id, name, category, lat, lng, address, attribution FROM places.places WHERE id = $1", [id]);
      return r.rows[0] ? toPlace(r.rows[0]) : null;
    },

    async getMany(ids: string[]): Promise<Map<string, Place>> {
      if (!ids.length) return new Map();
      const r = await db.query<Row>(
        "SELECT id, name, category, lat, lng, address, attribution FROM places.places WHERE id = ANY($1::uuid[])",
        [ids],
      );
      return new Map(r.rows.map((row) => [row.id, toPlace(row)]));
    },

    /** Байршлын ойролцоох газрууд (радиус метр), зайгаар эрэмбэлнэ. */
    async nearby(opts: { lat: number; lng: number; category?: Category; query?: string; subtype?: { kinds: string[]; names: string[] }; radiusM?: number; limit?: number }): Promise<Place[]> {
      const radius = opts.radiusM ?? 5000;
      const limit = Math.min(opts.limit ?? 10, 50);
      // Bounding box-оор эхэлж шүүгээд дараа нь яг зайг тооцно.
      const dLat = radius / 111_320;
      const dLng = radius / (111_320 * Math.cos((opts.lat * Math.PI) / 180));
      const params: unknown[] = [opts.lat, opts.lng, opts.lat - dLat, opts.lat + dLat, opts.lng - dLng, opts.lng + dLng, radius, limit + 10];
      let where = "lat BETWEEN $3 AND $4 AND lng BETWEEN $5 AND $6";
      if (opts.category) {
        params.push(opts.category);
        where += ` AND category = $${params.length}`;
      }
      if (opts.query) {
        params.push(`%${opts.query.toLowerCase().replace(/[%_\\]/g, "")}%`);
        where += ` AND lower(name) LIKE $${params.length}`;
      }
      if (opts.subtype) {
        params.push(opts.subtype.kinds);
        const k = params.length;
        params.push(opts.subtype.names.map((n) => `%${likeSafe(n)}%`));
        where += ` AND (kind = ANY($${k}::text[]) OR lower(name) LIKE ANY($${params.length}::text[]))`;
      }
      const r = await db.query<Row>(
        `SELECT * FROM (
           SELECT id, name, category, lat, lng, address, attribution, ${DIST} AS distance_m
           FROM places.places WHERE ${where}
         ) t WHERE distance_m <= $7 ORDER BY distance_m LIMIT $8`,
        params,
      );
      return dedupe(r.rows.map(toPlace)).slice(0, limit);
    },

    /** Ангиллаар жагсаана (нэрээр, cursor pagination). */
    async list(opts: { category?: Category; after?: string; limit?: number }): Promise<Place[]> {
      const params: unknown[] = [Math.min(opts.limit ?? 20, 50)];
      const conds: string[] = [];
      if (opts.category) {
        params.push(opts.category);
        conds.push(`category = $${params.length}`);
      }
      if (opts.after) {
        params.push(opts.after);
        conds.push(`(lower(name), id::text) > (SELECT lower(name), id::text FROM places.places WHERE id::text = $${params.length})`);
      }
      const r = await db.query<Row>(
        `SELECT id, name, category, lat, lng, address, attribution FROM places.places
         ${conds.length ? `WHERE ${conds.join(" AND ")}` : ""} ORDER BY lower(name), id::text LIMIT $1`,
        params,
      );
      return r.rows.map(toPlace);
    },
  };
}

export type PlacesService = ReturnType<typeof createPlacesService>;
