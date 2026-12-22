import type { Db } from "../../db.js";
import { CATEGORIES, type Category } from "../../lexicon/intents.js";
import { BRANDS } from "./branches.js";
import {
  BRAND_MERGE_RADIUS_M,
  brandNameMatch,
  compatibleCategory,
  distanceM,
  MERGE_RADIUS_M,
  matchScore,
  REVIEW_SCORE,
  sameName,
  shouldMerge,
} from "./merge.js";
import type { PlaceStatus } from "./status.js";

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
  facebook?: string | null;
  /** OSM хэлбэрийн цагийн хуваарь (газрын хуудсанд). */
  openingHours?: string | null;
  /** Ажиллаж байгаа эсэх (decision 0021); get(), nearby()-д. */
  status?: PlaceStatus;
  /** Ажиллаж байгааг батлах дохиотой (decision 0028): шинэ review, "ажиллаж байна", брэндийн жагсаалт, 2 эх сурвалж + утас. */
  verified?: boolean;
  statusReason?: string | null;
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
  facebook?: string | null;
  /** Эх сурвалжийн лиценз ("ODbL-1.0", "CDLA-Permissive-2.0", "facts:<url>"), бусдад API-аар өгөхөд шүүнэ (0018). */
  license?: string | null;
  /** Анхны (цэвэрлээгүй) бичлэг: дүрэм өөрчлөгдвөл дахин татахгүйгээр дахин тооцно. */
  raw?: unknown;
  /** Сүлжээний салбар: брэндийн нэрийн хувилбарууд ("ХХБ", "TDB", "Худалдаа хөгжлийн банк"). */
  aliases?: string[];
}

/** Шалгах дараалал дахь эргэлзээтэй давхардал (decision 0018). */
export interface MergeCandidate {
  placeId: string;
  placeName: string;
  placeSource: string;
  targetId: string;
  targetName: string;
  targetSource: string;
  score: number;
  reasons: string;
  status: string;
}

/** Талбар бүрийг аль эх сурвалжаас авах давуу эрэмбэ (decision 0018). Брэнд = компанийн өөрийн сайт. */
type SourceKind = "brand" | "osm" | "overture" | "foursquare";
const sourceKind = (source: string): SourceKind =>
  source.startsWith("brand:") || source === "test-brand"
    ? "brand"
    : source === "overture" || source === "test-overture"
      ? "overture"
      : source === "foursquare" || source === "test-foursquare"
        ? "foursquare"
        : "osm";
const FIELD_PRIORITY: Record<"coords" | "name" | "contact" | "facebook", SourceKind[]> = {
  // Салбарын координатыг компани өөрөө тавьсан нь хамгийн зөв; OSM-ийг хүмүүс газар дээр нь засдаг; Overture (FB) хамгийн сул.
  coords: ["brand", "osm", "overture", "foursquare"],
  // Брэндийн албан ёсны нэр ("ХХБ Баянцээл салбар") нь OSM-ийн ерөнхий "Худалдаа хөгжлийн банк"-аас тодорхой.
  name: ["brand", "osm", "overture", "foursquare"],
  // Утас, цаг, вэб, хаягийг компани өөрөө шинэчилдэг.
  contact: ["brand", "osm", "overture", "foursquare"],
  facebook: ["overture", "brand", "osm", "foursquare"],
};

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
  facebook?: string | null;
  status?: PlaceStatus;
  status_reason?: string | null;
  verified?: boolean;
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
  ...(r.phone !== undefined
    ? {
        phone: r.phone,
        website: r.website ?? null,
        facebook: r.facebook ?? null,
        openingHours: r.opening_hours ?? null,
      }
    : {}),
  ...(r.status !== undefined ? { status: r.status, statusReason: r.status_reason ?? null } : {}),
  ...(r.verified !== undefined ? { verified: r.verified } : {}),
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
const CHAINS_24 = ["gs25", "gs 25", "cu "];
const isOpen24 = (oh: string | null, name: string) => {
  const h = (oh ?? "").toLowerCase().replace(/ /g, "");
  if (h.startsWith("24/7") || h === "mo-su00:00-24:00" || h === "mo-su00:00-23:59") return true;
  const n = `${name.toLowerCase()} `;
  return CHAINS_24.some((c) => n.startsWith(c));
};
const OPEN24_SQL = `replace(lower(coalesce(opening_hours, '')), ' ', '') IN ('24/7', 'mo-su00:00-24:00', 'mo-su00:00-23:59')
  OR lower(coalesce(opening_hours, '')) LIKE '24/7%'
  OR lower(name) LIKE 'gs25%' OR lower(name) LIKE 'gs 25%' OR lower(name) LIKE 'cu %' OR lower(name) = 'cu'`;

/** Хайлт, жагсаалтад харагдах газрууд: хаагдсан (магадгүй) газрыг нууна (decision 0021). */
export const VISIBLE_SQL = "status IN ('open', 'unverified')";
// Баталгаатай (decision 0028) ×1, энгийн ×1.5, баталгаагүй ×3: 1 км-ийн баталгаатай газар 1.4 км-ийн энгийнээс түрүүлнэ.
const RANK_SQL = "distance_m * CASE WHEN status = 'unverified' THEN 3 WHEN verified_at IS NOT NULL THEN 1 ELSE 1.5 END";

/** LIKE-д тусгай тэмдэгтүүдийг хасна. */
const likeSafe = (s: string) => [...s.toLowerCase()].filter((c) => c !== "%" && c !== "_" && c !== "\\").join("");

export function createPlacesService(db: Db) {
  const recordSource = (placeId: string, p: PlaceInput) =>
    db.query(
      `INSERT INTO places.place_sources (source, source_id, place_id, name, lat, lng, confidence, raw_category, seen_at,
         license, address, phone, website, facebook, opening_hours, raw)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8, now(), $9,$10,$11,$12,$13,$14,$15)
       ON CONFLICT (source, source_id) DO UPDATE SET place_id = EXCLUDED.place_id, name = EXCLUDED.name, lat = EXCLUDED.lat,
         lng = EXCLUDED.lng, confidence = EXCLUDED.confidence, raw_category = EXCLUDED.raw_category, seen_at = now(),
         license = coalesce(EXCLUDED.license, places.place_sources.license), address = EXCLUDED.address, phone = EXCLUDED.phone,
         website = EXCLUDED.website, facebook = EXCLUDED.facebook, opening_hours = EXCLUDED.opening_hours,
         raw = coalesce(EXCLUDED.raw, places.place_sources.raw)`,
      [
        p.source,
        p.sourceId,
        placeId,
        p.name,
        p.lat,
        p.lng,
        p.confidence ?? null,
        p.kind ?? null,
        p.license ?? null,
        p.address ?? null,
        p.phone ?? null,
        p.website ?? null,
        p.facebook ?? null,
        p.openingHours ?? null,
        p.raw === undefined ? null : JSON.stringify(p.raw),
      ],
    );
  /** Хүрээн доторх өөр эх сурвалжийн газрууд (зайтай нь). */
  const nearbyOthers = async (p: PlaceInput, excludeId?: string, radius = MERGE_RADIUS_M) => {
    const d = radius / 111_320;
    const dLng = d / Math.cos((p.lat * Math.PI) / 180);
    const near = await db.query<{
      id: string;
      name: string;
      category: string;
      kind: string | null;
      lat: number;
      lng: number;
      phone: string | null;
      website: string | null;
      srcs: string[];
    }>(
      `SELECT id, name, category, kind, lat, lng, phone, website,
         (SELECT coalesce(array_agg(s.source), '{}') FROM places.place_sources s WHERE s.place_id = places.places.id) AS srcs
       FROM places.places
       WHERE lat BETWEEN $1 AND $2 AND lng BETWEEN $3 AND $4 AND NOT (source = $5) AND ($6::uuid IS NULL OR id <> $6::uuid)`,
      [p.lat - d, p.lat + d, p.lng - dLng, p.lng + dLng, p.source, excludeId ?? null],
    );
    return near.rows.map((c) => ({ ...c, dist: distanceM(p.lat, p.lng, c.lat, c.lng) }));
  };
  /** 150 м (брэнд бол 300 м) дотор нэр, ангилал нийцэх өөр эх сурвалжийн газрууд, ойроос нь. */
  const candidates = async (p: PlaceInput): Promise<{ id: string; dist: number; taken: boolean }[]> => {
    const near = await nearbyOthers(p, undefined, BRAND_MERGE_RADIUS_M);
    // Сүлжээний салбар: брэндийн нэртэй, нийцэх ангилал, 300 м дотор, ATM нь зөвхөн ATM-тай.
    const isBrandMatch = (c: (typeof near)[number]) => {
      // Утасны операторын салбар: брэндийн жагсаалтад "service", OSM shop=mobile_phone-д "shop".
      const operator = (x: string) => x === "service" || x === "shop";
      const catOk = compatibleCategory(c.category, p.category) || (operator(c.category) && operator(p.category));
      if (!catOk || c.dist > BRAND_MERGE_RADIUS_M) return false;
      if ((c.kind === "atm") !== (p.kind === "atm")) return false;
      // Шинэ бичлэг брэндийн салбар бол OSM/Overture-ийн "XacBank"-тай; эсвэл шинэ Overture бичлэг брэндийн салбартай.
      if (p.aliases?.length && brandNameMatch(c.name, p.aliases)) return true;
      const brandSrc = c.srcs.find((x) => sourceKind(x) === "brand");
      const aliases = brandSrc ? BRANDS[brandSrc.replace(/^brand:(test-)?/, "")]?.aliases : undefined;
      return !!aliases && brandNameMatch(p.name, aliases);
    };
    // Нэг газарт нэг брэндийн нэг л салбар: ойролцоо хоёр салбар нэг "XacBank" цэгт нийлэхгүй.
    const sameBrandTaken = (c: (typeof near)[number]) => sourceKind(p.source) === "brand" && c.srcs.includes(p.source);
    // ATM ба салбар нэр нь ижил ч өөр зүйл ("ХХБ ATM Сансар" / "ХХБ Сансар салбар").
    const atmClash = (c: (typeof near)[number]) => !!p.kind && !!c.kind && (c.kind === "atm") !== (p.kind === "atm");
    return near
      .filter((c) => !atmClash(c) && (shouldMerge(c, p, c.dist) || isBrandMatch(c)))
      .sort((a, b) => a.dist - b.dist)
      .map((c) => ({ id: c.id, dist: c.dist, taken: sameBrandTaken(c) }));
  };
  const findTarget = async (p: PlaceInput): Promise<string | null> =>
    (await candidates(p)).find((c) => !c.taken)?.id ?? null;
  /** Шинээр нэмсэн газрын эргэлзээтэй давхардлыг шалгах дараалалд нэмнэ. */
  const queueCandidates = async (placeId: string, p: PlaceInput) => {
    for (const c of await nearbyOthers(p, placeId)) {
      const { score, reasons } = matchScore(p, c, c.dist);
      if (score < REVIEW_SCORE) continue;
      await db.query(
        // Эсрэг чиглэлийн хос аль хэдийн байвал (дахин import) давхар асуухгүй.
        `INSERT INTO places.merge_candidates (place_id, target_id, score, reasons)
         SELECT $1,$2,$3,$4 WHERE NOT EXISTS (SELECT 1 FROM places.merge_candidates WHERE place_id = $2 AND target_id = $1)
         ON CONFLICT (place_id, target_id) DO UPDATE SET score = EXCLUDED.score, reasons = EXCLUDED.reasons
         WHERE places.merge_candidates.status = 'pending'`,
        [placeId, c.id, score, reasons.join(", ")],
      );
    }
  };
  /**
   * Газрын талбар бүрийг эх сурвалжуудаас давуу эрэмбээр сонгоно (decision 0018). Ямар ч эх сурвалж утгагүй бол
   * одоогийн утга хэвээр (хуучин import-оор орсон, place_sources-д талбаргүй мөр).
   */
  const recompute = async (placeId: string) => {
    const r = await db.query<{
      source: string;
      name: string;
      lat: number;
      lng: number;
      confidence: number | null;
      address: string | null;
      phone: string | null;
      website: string | null;
      facebook: string | null;
      opening_hours: string | null;
    }>(
      "SELECT source, name, lat, lng, confidence, address, phone, website, facebook, opening_hours FROM places.place_sources WHERE place_id = $1",
      [placeId],
    );
    if (r.rows.length < 2) return;
    const pick = <K extends keyof (typeof r.rows)[number]>(field: K, order: SourceKind[]) =>
      [...r.rows]
        .filter((x) => x[field] != null && x[field] !== "")
        .sort(
          (a, b) =>
            order.indexOf(sourceKind(a.source)) - order.indexOf(sourceKind(b.source)) ||
            (b.confidence ?? 1) - (a.confidence ?? 1),
        )[0];
    const coords = pick("lat", FIELD_PRIORITY.coords);
    const val = (field: "name" | "address" | "phone" | "website" | "opening_hours" | "facebook", order: SourceKind[]) =>
      pick(field, order)?.[field] ?? null;
    await db.query(
      `UPDATE places.places SET name = coalesce($2, name), lat = coalesce($3, lat), lng = coalesce($4, lng), address = coalesce($5, address),
         phone = coalesce($6, phone), website = coalesce($7, website), opening_hours = coalesce($8, opening_hours),
         facebook = coalesce($9, facebook), updated_at = now() WHERE id = $1`,
      [
        placeId,
        val("name", FIELD_PRIORITY.name),
        coords?.lat ?? null,
        coords?.lng ?? null,
        val("address", FIELD_PRIORITY.contact),
        val("phone", FIELD_PRIORITY.contact),
        val("website", FIELD_PRIORITY.contact),
        val("opening_hours", FIELD_PRIORITY.contact),
        val("facebook", FIELD_PRIORITY.facebook),
      ],
    );
  };
  /** Эх сурвалжийг газарт холбож, талбаруудыг давуу эрэмбээр дахин сонгоно (ангилал нь анхны эх сурвалжийнх). */
  const fill = async (target: string, p: PlaceInput) => {
    await db.query(
      `UPDATE places.places SET phone = coalesce(phone, $2), website = coalesce(website, $3), address = coalesce(address, $4),
         opening_hours = coalesce(opening_hours, $5), facebook = coalesce(facebook, $6), updated_at = now() WHERE id = $1`,
      [target, p.phone ?? null, p.website ?? null, p.address ?? null, p.openingHours ?? null, p.facebook ?? null],
    );
    await recordSource(target, p);
    await recompute(target);
  };
  const svc = {
    /** Зөвхөн E2E (E2E_SEED): өмнөх ажиллуулалтаас үлдсэн туршилтын газрыг (source='test') цэвэрлэнэ. */
    async removeTestPlaces(): Promise<number> {
      const r = await db.query(
        "DELETE FROM places.places WHERE source IN ('test', 'test-overture', 'test-foursquare') OR source LIKE 'brand:test-%'",
      );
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
      if (p.phone || p.website || p.facebook) {
        await db.query(
          "UPDATE places.places SET phone = coalesce($2, phone), website = coalesce($3, website), facebook = coalesce($4, facebook) WHERE id = $1",
          [id, p.phone ?? null, p.website ?? null, p.facebook ?? null],
        );
      }
      await recordSource(id, p);
      // Өөр эх сурвалжтай нийлсэн газар бол дахин import нь нэр/байршлыг давуу эрэмбийн эсрэг дарахгүй.
      await recompute(id);
      return id;
    },

    /**
     * Өөр эх сурвалжийн (Overture) газрыг санд нэгтгэнэ (decision 0013):
     * 150 м дотор нэр нь тохирох газар байвал түүнд холбож, хоосон утас/вэб/хаягийг нөхнө;
     * үгүй бол шинэ газар болгон нэмнэ. Дахин import хийхэд өмнөх холбоосоо ашиглана.
     * cleanup: өмнө нь тусдаа газар болж орсон бичлэг одоо өөр эх сурвалжийн газартай таарвал ("Urgoo 2" / "Өргөө II")
     * давхар газрыг устгаж нэгтгэнэ (canRemove: review-гүй эсэх). "preview"-г import script transaction дотор ажиллуулж буцаана.
     */
    /**
     * mergeExternal-ийн нэгтгэж болох газрууд, санд бичихгүй (брэндийн import нэг газарт нэг салбарыг ойроос нь оноохын
     * тулд бүх мөрийн хувьд урьдчилан тооцно). known = энэ мөр аль хэдийн орсон газар.
     */
    async mergeOptions(p: PlaceInput): Promise<{ known: string | null; options: { id: string; dist: number }[] }> {
      const prev = await db.query<{ place_id: string }>(
        "SELECT place_id FROM places.place_sources WHERE source = $1 AND source_id = $2",
        [p.source, p.sourceId],
      );
      if (prev.rows[0]) return { known: prev.rows[0].place_id, options: [] };
      return { known: null, options: (await candidates(p)).filter((c) => !c.taken) };
    },

    /** Эргэлзээтэй давхардлыг эзэмшигч шалгах дараалалд нэмнэ (review-merges.js). */
    async queueMergeCandidate(placeId: string, targetId: string, score: number, reasons: string) {
      await db.query(
        `INSERT INTO places.merge_candidates (place_id, target_id, score, reasons)
         SELECT $1,$2,$3,$4 WHERE NOT EXISTS (SELECT 1 FROM places.merge_candidates WHERE place_id = $2 AND target_id = $1)
         ON CONFLICT (place_id, target_id) DO NOTHING`,
        [placeId, targetId, score, reasons],
      );
    },

    async mergeExternal(
      p: PlaceInput,
      opts: {
        cleanup?: "off" | "preview" | "apply";
        canRemove?: (placeId: string) => Promise<boolean>;
        /** Урьдчилан оноосон газар (брэндийн import); null бол шинээр нэмнэ. Өгөөгүй бол хамгийн ойрыг хайна. */
        target?: string | null;
      } = {},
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
        if (!target || !(await (opts.canRemove ?? (async () => false))(own))) {
          const id = await svc.upsert(p);
          await queueCandidates(id, p);
          return { id, merged: false, isNew: false };
        }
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
      const target = prev.rows[0]?.place_id ?? (opts.target !== undefined ? opts.target : await findTarget(p));
      if (!target) {
        const id = await svc.upsert(p);
        await queueCandidates(id, p);
        return { id, merged: false, isNew: true };
      }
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

    recompute,

    /** Шалгах дараалал (эзэмшигчид): оноогоор эрэмбэлсэн эргэлзээтэй давхардлууд. */
    async mergeCandidates(opts: { status?: string; limit?: number } = {}): Promise<MergeCandidate[]> {
      const r = await db.query<{
        place_id: string;
        pn: string;
        ps: string;
        target_id: string;
        tn: string;
        ts: string;
        score: number;
        reasons: string;
        status: string;
      }>(
        `SELECT c.place_id, p.name AS pn, p.source AS ps, c.target_id, t.name AS tn, t.source AS ts, c.score, c.reasons, c.status
         FROM places.merge_candidates c JOIN places.places p ON p.id = c.place_id JOIN places.places t ON t.id = c.target_id
         WHERE c.status = $1 ORDER BY c.score DESC, c.created_at LIMIT $2`,
        [opts.status ?? "pending", Math.min(opts.limit ?? 50, 500)],
      );
      return r.rows.map((x) => ({
        placeId: x.place_id,
        placeName: x.pn,
        placeSource: x.ps,
        targetId: x.target_id,
        targetName: x.tn,
        targetSource: x.ts,
        score: x.score,
        reasons: x.reasons,
        status: x.status,
      }));
    },

    /**
     * Эзэмшигчийн шийдвэр: merge бол place_id-ийн эх сурвалжуудыг target руу шилжүүлж, давхар газрыг устгана
     * (review-тэй бол canRemove=false → нэгтгэхгүй, "kept" гэж буцаана). reject бол дахин асуухгүй.
     */
    async resolveCandidate(
      placeId: string,
      targetId: string,
      decision: "merge" | "reject",
      canRemove: (id: string) => Promise<boolean>,
    ): Promise<"merged" | "rejected" | "kept" | "missing"> {
      const c = await db.query(
        "SELECT 1 FROM places.merge_candidates WHERE place_id = $1 AND target_id = $2 AND status = 'pending'",
        [placeId, targetId],
      );
      if (!c.rowCount) return "missing";
      if (decision === "reject") {
        await db.query(
          "UPDATE places.merge_candidates SET status = 'rejected', decided_at = now() WHERE place_id = $1 AND target_id = $2",
          [placeId, targetId],
        );
        return "rejected";
      }
      if (!(await canRemove(placeId))) return "kept";
      await db.query("UPDATE places.place_sources SET place_id = $2 WHERE place_id = $1", [placeId, targetId]);
      await db.query(
        "INSERT INTO places.saved (account_id, place_id) SELECT account_id, $2 FROM places.saved WHERE place_id = $1 ON CONFLICT DO NOTHING",
        [placeId, targetId],
      );
      await db.query(
        "UPDATE places.merge_candidates SET status = 'merged', decided_at = now() WHERE place_id = $1 AND target_id = $2",
        [placeId, targetId],
      );
      await db.query("DELETE FROM places.places WHERE id = $1", [placeId]);
      await recompute(targetId);
      return "merged";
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
        "SELECT id, name, category, lat, lng, address, attribution, opening_hours, phone, website, facebook, status, status_reason, (verified_at IS NOT NULL) AS verified FROM places.places WHERE id = $1",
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
      let where = `lat BETWEEN $3 AND $4 AND lng BETWEEN $5 AND $6 AND ${VISIBLE_SQL}`;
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
           SELECT id, name, category, lat, lng, address, attribution, opening_hours, status, verified_at,
             (verified_at IS NOT NULL) AS verified, phone, website, facebook, ${DIST} AS distance_m
           FROM places.places WHERE ${where}
         ) t WHERE distance_m <= $7 ORDER BY ${RANK_SQL} LIMIT $8`,
        params,
      );
      return dedupe(r.rows.map(toPlace)).slice(0, limit);
    },

    /** Ангиллаар жагсаана (нэрээр, cursor pagination). */
    async list(opts: { category?: Category; after?: string; limit?: number }): Promise<Place[]> {
      const params: unknown[] = [Math.min(opts.limit ?? 20, 50)];
      const conds: string[] = [VISIBLE_SQL];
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
         WHERE ${conds.join(" AND ")} ORDER BY lower(name), id::text LIMIT $1`,
        params,
      );
      return r.rows.map(toPlace);
    },
  };
  return svc;
}

export type PlacesService = ReturnType<typeof createPlacesService>;
