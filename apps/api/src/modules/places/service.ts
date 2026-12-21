import type { Db } from "../../db.js";
import { CATEGORIES, type Category } from "../../lexicon/intents.js";
import { distanceM, MERGE_RADIUS_M, sameName, shouldMerge } from "./merge.js";

export { CATEGORIES, type Category };

export interface Place {
  id: string;
  name: string;
  category: Category;
  lat: number;
  lng: number;
  address: string | null;
  attribution: string | null;
  distanceM?: number;
  /** 24 цаг ажилладаг (OSM opening_hours "24/7" эсвэл 24 цагийн сүлжээ). */
  open24: boolean;
  /** Цаг нь бүртгэлгүй, сүлжээний нэрээр (GS25, CU) 24 цаг гэж таамагласан. */
  open24Assumed: boolean;
  phone?: string | null;
  website?: string | null;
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
  openingHours?: string | null;
  phone?: string | null;
  website?: string | null;
  /** Эх сурвалжийн итгэлцүүр (Overture confidence 0..1). */
  confidence?: number | null;
}

/** Эх сурвалжийн бичлэг бүр (газрын хуудсанд "Мэдээллийн эх сурвалж"-д). */
export interface PlaceSource {
  source: string;
  sourceId: string;
}

interface Row {
  id: string;
  name: string;
  category: Category;
  lat: number;
  lng: number;
  address: string | null;
  attribution: string | null;
  opening_hours?: string | null;
  distance_m?: number | null;
  phone?: string | null;
  website?: string | null;
}

const toPlace = (r: Row): Place => ({
  id: r.id,
  name: r.name,
  category: r.category,
  lat: r.lat,
  lng: r.lng,
  address: r.address,
  attribution: r.attribution,
  open24: isOpen24(r.opening_hours ?? null, r.name),
  open24Assumed: isOpen24(r.opening_hours ?? null, r.name) && !isOpen24(r.opening_hours ?? null, ""),
  ...(r.distance_m != null ? { distanceM: Math.round(r.distance_m) } : {}),
  ...(r.phone !== undefined ? { phone: r.phone, website: r.website ?? null } : {}),
});

// Haversine (метр). ~300 хэрэглэгч, UB-ийн хэдэн мянган газарт PostGIS шаардлагагүй;
// өсвөл PostGIS + GiST индекс рүү шилжинэ (0006).
const DIST = `6371000 * 2 * asin(sqrt(power(sin(radians(lat - $1) / 2), 2) + cos(radians($1)) * cos(radians(lat)) * power(sin(radians(lng - $2) / 2), 2)))`;

/**
 * Нэг газар цэг ба барилга хэлбэрээр, эсвэл кирилл/латин нэрээр давхар бүртгэгддэг ("Өргөө II" / "Urgoo 2"):
 * ижил ангилал, нэр тохирох, ~200 м доторх нэгийг нь үлдээнэ.
 */
const dedupe = (list: Place[]) =>
  list.filter(
    (p, i) =>
      !list
        .slice(0, i)
        .some(
          (q) =>
            q.category === p.category &&
            Math.abs(q.lat - p.lat) < 0.0018 &&
            Math.abs(q.lng - p.lng) < 0.0027 &&
            (q.name.trim().toLowerCase() === p.name.trim().toLowerCase() || sameName(q.name, p.name)),
        ),
  );

/** 24 цаг ажилладаг сүлжээ (UB-д GS25, CU дэлгүүрүүд ихэвчлэн 24 цаг; OSM-д цаг бичигдээгүй байдаг). */
const CHAINS_24 = ["gs25", "gs 25", "cu ", "circle k"];
const isOpen24 = (oh: string | null, name: string) => {
  const h = (oh ?? "").toLowerCase().replace(/ /g, "");
  if (h.startsWith("24/7") || h === "mo-su00:00-24:00" || h === "mo-su00:00-23:59") return true;
  const n = `${name.toLowerCase()} `;
  return CHAINS_24.some((c) => n.startsWith(c));
};
const OPEN24_SQL = `replace(lower(coalesce(opening_hours, '')), ' ', '') IN ('24/7', 'mo-su00:00-24:00', 'mo-su00:00-23:59')
  OR lower(coalesce(opening_hours, '')) LIKE '24/7%'
  OR lower(name) LIKE 'gs25%' OR lower(name) LIKE 'gs 25%' OR lower(name) LIKE 'cu %' OR lower(name) = 'cu' OR lower(name) LIKE 'circle k%'`;

/** LIKE-д тусгай тэмдэгтүүдийг хасна. */
const likeSafe = (s: string) => [...s.toLowerCase()].filter((c) => c !== "%" && c !== "_" && c !== "\\").join("");

export function createPlacesService(db: Db) {
  const recordSource = (placeId: string, p: PlaceInput) =>
    db.query(
      `INSERT INTO places.place_sources (source, source_id, place_id, name, lat, lng, confidence, raw_category, seen_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8, now())
       ON CONFLICT (source, source_id) DO UPDATE SET place_id = EXCLUDED.place_id, name = EXCLUDED.name, lat = EXCLUDED.lat,
         lng = EXCLUDED.lng, confidence = EXCLUDED.confidence, raw_category = EXCLUDED.raw_category, seen_at = now()`,
      [p.source, p.sourceId, placeId, p.name, p.lat, p.lng, p.confidence ?? null, p.kind ?? null],
    );
  /** 150 м дотор нэр, ангилал нийцэх өөр эх сурвалжийн газар. */
  const findTarget = async (p: PlaceInput): Promise<string | null> => {
    const d = MERGE_RADIUS_M / 111_320;
    const dLng = d / Math.cos((p.lat * Math.PI) / 180);
    const near = await db.query<{ id: string; name: string; category: string; lat: number; lng: number }>(
      `SELECT id, name, category, lat, lng FROM places.places
       WHERE lat BETWEEN $1 AND $2 AND lng BETWEEN $3 AND $4 AND NOT (source = $5)`,
      [p.lat - d, p.lat + d, p.lng - dLng, p.lng + dLng, p.source],
    );
    const best = near.rows
      .map((c) => ({ ...c, dist: distanceM(p.lat, p.lng, c.lat, c.lng) }))
      .filter((c) => shouldMerge(c, p, c.dist))
      .sort((a, b) => a.dist - b.dist)[0];
    return best?.id ?? null;
  };
  /** Үндсэн мэдээлэл (нэр, ангилал, байршил) нь анхны эх сурвалжаас; зөвхөн хоосон талбарыг нөхнө. */
  const fill = async (target: string, p: PlaceInput) => {
    await db.query(
      `UPDATE places.places SET phone = coalesce(phone, $2), website = coalesce(website, $3), address = coalesce(address, $4),
         opening_hours = coalesce(opening_hours, $5), updated_at = now() WHERE id = $1`,
      [target, p.phone ?? null, p.website ?? null, p.address ?? null, p.openingHours ?? null],
    );
    await recordSource(target, p);
  };
  const svc = {
    /** Зөвхөн E2E (E2E_SEED): өмнөх ажиллуулалтаас үлдсэн туршилтын газрыг (source='test') цэвэрлэнэ. */
    async removeTestPlaces(): Promise<number> {
      const r = await db.query("DELETE FROM places.places WHERE source IN ('test', 'test-overture')");
      return r.rowCount ?? 0;
    },
    async upsert(p: PlaceInput): Promise<string> {
      const r = await db.query<{ id: string }>(
        `INSERT INTO places.places (source, source_id, name, category, lat, lng, address, attribution, kind, opening_hours)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
         ON CONFLICT (source, source_id) DO UPDATE
           SET name = EXCLUDED.name, category = EXCLUDED.category, lat = EXCLUDED.lat, lng = EXCLUDED.lng,
               address = coalesce(EXCLUDED.address, places.places.address), attribution = EXCLUDED.attribution, kind = EXCLUDED.kind,
               opening_hours = coalesce(EXCLUDED.opening_hours, places.places.opening_hours), updated_at = now()
         RETURNING id`,
        [
          p.source,
          p.sourceId,
          p.name,
          p.category,
          p.lat,
          p.lng,
          p.address ?? null,
          p.attribution ?? null,
          p.kind ?? null,
          p.openingHours ?? null,
        ],
      );
      const id = r.rows[0]!.id;
      if (p.phone || p.website) {
        await db.query(
          "UPDATE places.places SET phone = coalesce($2, phone), website = coalesce($3, website) WHERE id = $1",
          [id, p.phone ?? null, p.website ?? null],
        );
      }
      await recordSource(id, p);
      return id;
    },

    /**
     * Өөр эх сурвалжийн (Overture) газрыг санд нэгтгэнэ (decision 0013):
     * 150 м дотор нэр нь тохирох газар байвал түүнд холбож, хоосон утас/вэб/хаягийг нөхнө;
     * үгүй бол шинэ газар болгон нэмнэ. Дахин import хийхэд өмнөх холбоосоо ашиглана.
     * cleanup: өмнө нь тусдаа газар болж орсон бичлэг одоо өөр эх сурвалжийн газартай таарвал ("Urgoo 2" / "Өргөө II")
     * давхар газрыг устгаж нэгтгэнэ (canRemove: review-гүй эсэх). "preview"-г import script transaction дотор ажиллуулж буцаана.
     */
    async mergeExternal(
      p: PlaceInput,
      opts: { cleanup?: "off" | "preview" | "apply"; canRemove?: (placeId: string) => Promise<boolean> } = {},
    ): Promise<{ id: string; merged: boolean; isNew: boolean; relinked?: boolean }> {
      const prev = await db.query<{ place_id: string; own: boolean }>(
        `SELECT s.place_id, (p.source = s.source AND p.source_id = s.source_id) AS own
         FROM places.place_sources s JOIN places.places p ON p.id = s.place_id WHERE s.source = $1 AND s.source_id = $2`,
        [p.source, p.sourceId],
      );
      const own = prev.rows[0]?.own ? prev.rows[0].place_id : null;
      if (own) {
        const cleanup = opts.cleanup ?? "off";
        const target = cleanup === "off" ? null : await findTarget(p);
        if (!target || !(await (opts.canRemove ?? (async () => false))(own)))
          return { id: await svc.upsert(p), merged: false, isNew: false };
        // Хадгалсан хэрэглэгчдийг үлдэх газар руу шилжүүлнэ (үгүй бол ON DELETE CASCADE-аар чимээгүй алга болно).
        await db.query(
          `INSERT INTO places.saved (account_id, place_id, created_at)
           SELECT account_id, $2, created_at FROM places.saved WHERE place_id = $1 ON CONFLICT DO NOTHING`,
          [own, target],
        );
        await db.query("DELETE FROM places.places WHERE id = $1", [own]);
        await fill(target, p);
        return { id: target, merged: true, isNew: false, relinked: true };
      }
      const target = prev.rows[0]?.place_id ?? (await findTarget(p));
      if (!target) return { id: await svc.upsert(p), merged: false, isNew: true };
      await fill(target, p);
      return { id: target, merged: true, isNew: !prev.rows[0] };
    },

    /**
     * Сүүлийн import-д орохгүй болсон (шүүлт чангарсан, Overture-оос хасагдсан) энэ эх сурвалжийн өөрийн газрууд.
     * apply=false бол зөвхөн жагсаана. Review-тэй газрыг устгахгүй (canRemove).
     */
    async pruneStale(
      source: string,
      seenBefore: Date,
      canRemove: (placeId: string) => Promise<boolean>,
      apply: boolean,
    ): Promise<{ count: number; sample: string[] }> {
      const r = await db.query<{ id: string; name: string }>(
        `SELECT p.id, p.name FROM places.places p JOIN places.place_sources s ON s.place_id = p.id AND s.source = p.source AND s.source_id = p.source_id
         WHERE p.source = $1 AND s.seen_at < $2
           -- Өөр эх сурвалж баталж байгаа, эсвэл хэн нэгэн хадгалсан газрыг устгахгүй.
           AND NOT EXISTS (SELECT 1 FROM places.place_sources o WHERE o.place_id = p.id AND o.source <> p.source)
           AND NOT EXISTS (SELECT 1 FROM places.saved v WHERE v.place_id = p.id)`,
        [source, seenBefore],
      );
      const removable: { id: string; name: string }[] = [];
      for (const row of r.rows) if (await canRemove(row.id)) removable.push(row);
      if (apply && removable.length)
        await db.query("DELETE FROM places.places WHERE id = ANY($1::uuid[])", [removable.map((x) => x.id)]);
      return { count: removable.length, sample: removable.map((x) => x.name) };
    },

    /** Газрын эх сурвалжууд (газрын хуудсанд лицензийн дурдлага харуулахад). */
    async sources(id: string): Promise<PlaceSource[]> {
      const r = await db.query<{ source: string; source_id: string }>(
        "SELECT source, source_id FROM places.place_sources WHERE place_id = $1 ORDER BY source",
        [id],
      );
      return r.rows.map((x) => ({ source: x.source, sourceId: x.source_id }));
    },

    async get(id: string): Promise<Place | null> {
      const r = await db.query<Row>(
        "SELECT id, name, category, lat, lng, address, attribution, opening_hours, phone, website FROM places.places WHERE id = $1",
        [id],
      );
      return r.rows[0] ? toPlace(r.rows[0]) : null;
    },

    /** Хэрэглэгчийн хадгалсан газрууд (places.saved, зөвхөн эзэндээ). */
    async isSaved(accountId: string, placeId: string): Promise<boolean> {
      const r = await db.query("SELECT 1 FROM places.saved WHERE account_id = $1 AND place_id = $2", [
        accountId,
        placeId,
      ]);
      return !!r.rowCount;
    },
    async setSaved(accountId: string, placeId: string, on: boolean): Promise<void> {
      if (on)
        await db.query("INSERT INTO places.saved (account_id, place_id) VALUES ($1, $2) ON CONFLICT DO NOTHING", [
          accountId,
          placeId,
        ]);
      else await db.query("DELETE FROM places.saved WHERE account_id = $1 AND place_id = $2", [accountId, placeId]);
    },
    async savedList(accountId: string, limit = 100): Promise<Place[]> {
      const r = await db.query<Row>(
        `SELECT p.id, p.name, p.category, p.lat, p.lng, p.address, p.attribution, p.opening_hours
         FROM places.saved s JOIN places.places p ON p.id = s.place_id
         WHERE s.account_id = $1 ORDER BY s.created_at DESC LIMIT $2`,
        [accountId, limit],
      );
      return r.rows.map(toPlace);
    },

    async getMany(ids: string[]): Promise<Map<string, Place>> {
      if (!ids.length) return new Map();
      const r = await db.query<Row>(
        "SELECT id, name, category, lat, lng, address, attribution, opening_hours FROM places.places WHERE id = ANY($1::uuid[])",
        [ids],
      );
      return new Map(r.rows.map((row) => [row.id, toPlace(row)]));
    },

    /** Байршлын ойролцоох газрууд (радиус метр), зайгаар эрэмбэлнэ. */
    async nearby(opts: {
      lat: number;
      lng: number;
      category?: Category;
      query?: string;
      subtype?: { kinds: string[]; names: string[] };
      open24?: boolean;
      radiusM?: number;
      limit?: number;
    }): Promise<Place[]> {
      const radius = opts.radiusM ?? 5000;
      const limit = Math.min(opts.limit ?? 10, 50);
      // Bounding box-оор эхэлж шүүгээд дараа нь яг зайг тооцно.
      const dLat = radius / 111_320;
      const dLng = radius / (111_320 * Math.cos((opts.lat * Math.PI) / 180));
      const params: unknown[] = [
        opts.lat,
        opts.lng,
        opts.lat - dLat,
        opts.lat + dLat,
        opts.lng - dLng,
        opts.lng + dLng,
        radius,
        limit + 10,
      ];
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
      if (opts.open24) where += ` AND (${OPEN24_SQL})`;
      const r = await db.query<Row>(
        `SELECT * FROM (
           SELECT id, name, category, lat, lng, address, attribution, opening_hours, ${DIST} AS distance_m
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
        conds.push(
          `(lower(name), id::text) > (SELECT lower(name), id::text FROM places.places WHERE id::text = $${params.length})`,
        );
      }
      const r = await db.query<Row>(
        `SELECT id, name, category, lat, lng, address, attribution, opening_hours FROM places.places
         ${conds.length ? `WHERE ${conds.join(" AND ")}` : ""} ORDER BY lower(name), id::text LIMIT $1`,
        params,
      );
      return r.rows.map(toPlace);
    },
  };
  return svc;
}

export type PlacesService = ReturnType<typeof createPlacesService>;
