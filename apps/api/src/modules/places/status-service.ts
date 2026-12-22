// Газрын status-ийг (open / unverified / likely_closed / closed) дохионоос тооцож хадгална (decision 0021).
// Хэрэглэгчийн "хаагдсан / ажиллаж байна" мэдэгдлийг хадгална. Газрыг устгахгүй.
import type { Db } from "../../db.js";
import { distanceM } from "../../geo.js";
import { BRANDS } from "./branches.js";
import { brandNameMatch } from "./merge.js";
import { BRANCH_NAME, chainKey, decideStatus, decideVerified, type PlaceStatus, type StatusSource } from "./status.js";

/** Брэндийн жагсаалт "ачаалагдсан" гэж үзэх доод тоо: цөөн мөртэй бол дутуу жагсаалтаар газрыг нуухгүй. */
const BRAND_LIST_MIN = 10;
/** Брэндийн нэртэй газраас энэ зайд албан ёсны салбар байхгүй бол жагсаалтад алга гэж үзнэ. */
const BRAND_NEAR_M = 300;
/** Ижил нэртэй ийм олон газар байвал сүлжээ гэж үзнэ. */
const CHAIN_MIN = 3;
/** Банк, шатахуун: УБ-д бараг бүгд сүлжээ; салбар нь брэндийн жагсаалтаар шалгагдана, "хуучин засвар"-аар доош оруулахгүй. */
const CHAIN_CATEGORIES = new Set(["bank", "fuel"]);
/** Эх сурвалжийн сүүлийн татлагаас ийм хугацаагаар хоцорсон бичлэг "татлагад ороогүй". */
const STALE_MS = 86_400_000;
/** Хуучрах эсэхийг зөвхөн бүтэн татлага хийдэг эх сурвалжид шалгана (curated, test гараар нэмэгддэг). */
const tracksStaleness = (source: string) => source === "osm" || source === "overture" || source.startsWith("brand:");

export interface StatusChange {
  id: string;
  name: string;
  from: PlaceStatus;
  to: PlaceStatus;
  reason: string;
}

export interface RefreshResult {
  /** "status:reason" → тоо (бүх шалгасан газар). */
  counts: Record<string, number>;
  /** "Баталгаатай" дохионы шалтгаан → тоо (decision 0028); "none" = дохиогүй. */
  verified: Record<string, number>;
  changes: StatusChange[];
  /** verified_reason өөрчлөгдөх газрууд (apply үед verified_at-ийг бичнэ). */
  verifiedChanges: { id: string; name: string; reason: string | null }[];
}

type LastReviewAt = (placeIds: string[]) => Promise<Map<string, Date>>;

// Кирилл "АТМ"-ийг ч танина (\b нь кирилл үсгийг үсэг гэж үздэггүй).
export const isAtm = (kind: string | null, name: string) =>
  kind === "atm" || /(^|[^\p{L}])(atm|атм)(?![\p{L}])/iu.test(name);

export type BrandBranch = { lat: number; lng: number; atm: boolean };

/**
 * Брэндийн нэртэй салбар боловч албан ёсны жагсаалтад (300 м дотор) алга эсэх.
 * ATM-ийг шалгахгүй: банкны ATM-ийн жагсаалт бүрэн биш (PC 2026-12-23: ажиллаж буй 3 Төрийн банкны ATM
 * нуугдах байсан), тиймээс ATM-ийг жагсаалтад байхгүй гэдгээр нуухгүй (decision 0030).
 */
export function missingFromBrandList(
  p: { name: string; kind: string | null; category: string; lat: number; lng: number },
  own: { source: string }[],
  byBrand: Map<string, BrandBranch[]>,
): boolean {
  if (own.some((s) => s.source.startsWith("brand:")) || !BRANCH_NAME.test(p.name)) return false;
  if (isAtm(p.kind, p.name)) return false;
  for (const [dom, b] of Object.entries(BRANDS)) {
    if (b.category !== p.category || !brandNameMatch(p.name, b.aliases)) continue;
    const list = (byBrand.get(dom) ?? []).filter((x) => !x.atm);
    // Салбарын жагсаалт бүрэн биш бол шийдэхгүй.
    if (list.length < BRAND_LIST_MIN) return false;
    return !list.some((x) => distanceM(x, p) <= BRAND_NEAR_M);
  }
  return false;
}

export function createPlaceStatusService(db: Db, deps: { lastReviewAt: LastReviewAt }) {
  const svc = {
    /**
     * Status-ийг дахин тооцно. ids өгвөл зөвхөн тэднийг, үгүй бол бүх газрыг.
     * apply=false (урьдчилан харах) үед юу өөрчлөгдөхийг буцаана, хадгалахгүй.
     */
    async refresh(opts: { ids?: string[]; apply: boolean; now?: Date }): Promise<RefreshResult> {
      const now = opts.now ?? new Date();
      const filter = opts.ids ? "WHERE p.id = ANY($1::uuid[])" : "";
      const args = opts.ids ? [opts.ids] : [];
      const places = (
        await db.query<{
          id: string;
          name: string;
          category: string;
          lat: number;
          lng: number;
          kind: string | null;
          status: PlaceStatus;
          status_reason: string | null;
          thin: boolean;
          has_phone: boolean;
          verified_reason: string | null;
        }>(
          `SELECT p.id, p.name, p.category, p.lat, p.lng, p.kind, p.status, p.status_reason,
             (p.phone IS NULL AND p.website IS NULL AND p.opening_hours IS NULL) AS thin,
             (p.phone IS NOT NULL) AS has_phone, p.verified_reason
           FROM places.places p ${filter}`,
          args,
        )
      ).rows;
      if (!places.length) return { counts: {}, verified: {}, changes: [], verifiedChanges: [] };
      const ids = places.map((p) => p.id);

      const latest = new Map(
        (
          await db.query<{ source: string; at: Date }>(
            "SELECT source, max(seen_at) AS at FROM places.place_sources GROUP BY source",
          )
        ).rows.map((r) => [r.source, new Date(r.at).getTime()]),
      );
      const sources = new Map<string, StatusSource[]>();
      for (const s of (
        await db.query<{ place_id: string; source: string; confidence: number | null; raw: unknown; seen_at: Date }>(
          "SELECT place_id, source, confidence, raw, seen_at FROM places.place_sources WHERE place_id = ANY($1::uuid[])",
          [ids],
        )
      ).rows) {
        const newest = latest.get(s.source) ?? 0;
        const stale = tracksStaleness(s.source) && newest - new Date(s.seen_at).getTime() > STALE_MS;
        const list = sources.get(s.place_id) ?? [];
        list.push({ source: s.source, confidence: s.confidence, raw: s.raw, stale });
        sources.set(s.place_id, list);
      }

      const reports = new Map(
        (
          await db.query<{ place_id: string; closed: string; open: string; last_closed: Date | null }>(
            `SELECT place_id, count(*) FILTER (WHERE kind = 'closed') AS closed, count(*) FILTER (WHERE kind = 'open') AS open,
               max(created_at) FILTER (WHERE kind = 'closed') AS last_closed
             FROM places.place_reports WHERE place_id = ANY($1::uuid[]) GROUP BY place_id`,
            [ids],
          )
        ).rows.map((r) => [
          r.place_id,
          {
            closed: Number(r.closed),
            open: Number(r.open),
            lastClosedAt: r.last_closed ? new Date(r.last_closed) : null,
          },
        ]),
      );
      const lastReview = await deps.lastReviewAt(ids);
      // Сүлжээ: ижил ангилалд нэрийн түлхүүр (chainKey: латинчилсан, "банк/ATM/салбар/ШТС"-гүй эхний 5 үсэг) нь
      // CHAIN_MIN+ газарт давтагдана. "Хаан банк", "Khan bank", "Хаанбанк", "khaan bank ATM" нэг түлхүүртэй (PC 2026-12-22).
      const keyCounts = new Map<string, number>();
      for (const r of (await db.query<{ name: string; category: string }>("SELECT name, category FROM places.places"))
        .rows) {
        const k = chainKey(r.name);
        if (k) keyCounts.set(`${r.category}:${k}`, (keyCounts.get(`${r.category}:${k}`) ?? 0) + 1);
      }
      const chainByKey = (name: string, category: string) => {
        const k = chainKey(name);
        return !!k && (keyCounts.get(`${category}:${k}`) ?? 0) >= CHAIN_MIN;
      };
      const brandNamed = (name: string, category: string) =>
        Object.values(BRANDS).some((b) => b.category === category && brandNameMatch(name, b.aliases));

      // Брэндийн албан ёсны салбарууд (брэнд эх сурвалжтай газрууд), брэнд бүрээр.
      const brandPlaces = (
        await db.query<{ source: string; lat: number; lng: number; atm: boolean }>(
          `SELECT s.source, p.lat, p.lng, (coalesce(p.kind, '') = 'atm' OR p.name ~* '\\m(atm|атм)\\M') AS atm
           FROM places.place_sources s JOIN places.places p ON p.id = s.place_id WHERE s.source LIKE 'brand:%'`,
        )
      ).rows;
      const byBrand = new Map<string, typeof brandPlaces>();
      for (const b of brandPlaces) {
        // E2E-ийн /dev/branch-row "brand:test-<домэйн>" бичдэг: тест DB-д жинхэнэ брэндтэй адил тооцно.
        const dom = b.source.replace(/^brand:(test-)?/, "");
        const list = byBrand.get(dom) ?? [];
        list.push(b);
        byBrand.set(dom, list);
      }
      const notInBrandList = (p: (typeof places)[number], own: StatusSource[]) => missingFromBrandList(p, own, byBrand);

      const counts: Record<string, number> = {};
      const verified: Record<string, number> = {};
      const changes: StatusChange[] = [];
      const verifiedChanges: RefreshResult["verifiedChanges"] = [];
      for (const p of places) {
        const own = sources.get(p.id) ?? [];
        const r = decideStatus({
          name: p.name,
          sources: own,
          lastReviewAt: lastReview.get(p.id) ?? null,
          reports: reports.get(p.id) ?? { closed: 0, open: 0, lastClosedAt: null },
          notInBrandList: notInBrandList(p, own),
          thin: p.thin,
          chain:
            CHAIN_CATEGORIES.has(p.category) ||
            chainByKey(p.name, p.category) ||
            brandNamed(p.name, p.category) ||
            own.some((s) => s.source.startsWith("brand:")),
          now,
        });
        const key = `${r.status}:${r.reason}`;
        counts[key] = (counts[key] ?? 0) + 1;
        if (r.status !== p.status || (r.reason !== p.status_reason && r.status !== "open"))
          changes.push({ id: p.id, name: p.name, from: p.status, to: r.status, reason: r.reason });
        const rep = reports.get(p.id);
        const v = decideVerified({
          status: r.status,
          lastReviewAt: lastReview.get(p.id) ?? null,
          reports: { closed: rep?.closed ?? 0, open: rep?.open ?? 0 },
          sources: own,
          hasPhone: p.has_phone,
          now,
        });
        verified[v ?? "none"] = (verified[v ?? "none"] ?? 0) + 1;
        if (v !== p.verified_reason) verifiedChanges.push({ id: p.id, name: p.name, reason: v });
      }
      if (opts.apply && verifiedChanges.length)
        await db.query(
          `UPDATE places.places p SET verified_reason = c.reason,
             verified_at = CASE WHEN c.reason IS NULL THEN NULL ELSE now() END
           FROM unnest($1::uuid[], $2::text[]) AS c(id, reason) WHERE p.id = c.id`,
          [verifiedChanges.map((c) => c.id), verifiedChanges.map((c) => c.reason)],
        );
      if (opts.apply && changes.length)
        await db.query(
          `UPDATE places.places p SET status = c.status, status_reason = c.reason, status_at = now()
           FROM unnest($1::uuid[], $2::text[], $3::text[]) AS c(id, status, reason) WHERE p.id = c.id`,
          [changes.map((c) => c.id), changes.map((c) => c.to), changes.map((c) => c.reason)],
        );
      return { counts, verified, changes, verifiedChanges };
    },

    /** Хэрэглэгчийн мэдэгдэл (нэг хүн нэг газарт нэг санал, сүүлийнх нь хүчинтэй), дараа нь status-ийг шууд дахин тооцно. */
    async report(placeId: string, accountId: string, kind: "closed" | "open"): Promise<PlaceStatus> {
      await db.query(
        `INSERT INTO places.place_reports (place_id, account_id, kind) VALUES ($1, $2, $3)
         ON CONFLICT (place_id, account_id) DO UPDATE SET kind = EXCLUDED.kind, created_at = now()`,
        [placeId, accountId, kind],
      );
      await svc.refresh({ ids: [placeId], apply: true });
      const r = await db.query<{ status: PlaceStatus }>("SELECT status FROM places.places WHERE id = $1", [placeId]);
      return r.rows[0]!.status;
    },

    async myReport(placeId: string, accountId: string | undefined): Promise<"closed" | "open" | null> {
      if (!accountId) return null;
      const r = await db.query<{ kind: "closed" | "open" }>(
        "SELECT kind FROM places.place_reports WHERE place_id = $1 AND account_id = $2",
        [placeId, accountId],
      );
      return r.rows[0]?.kind ?? null;
    },
  };
  return svc;
}

export type PlaceStatusService = ReturnType<typeof createPlaceStatusService>;
