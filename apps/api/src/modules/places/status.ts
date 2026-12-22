// Газар ажиллаж байгаа эсэхийг дохиогоор шийднэ (decision 0021). Цэвэр функц: бааз, сүлжээ хэрэглэхгүй, unit тестлэгдэнэ.
// Газрыг устгахгүй, зөвхөн status тавина: likely_closed / closed нь хайлт, жагсаалтаас нуугдана, unverified доош орно.

import { skeleton } from "../../lexicon/normalize.js";

export type PlaceStatus = "open" | "unverified" | "likely_closed" | "closed";

export interface StatusSource {
  source: string;
  confidence: number | null;
  /** Эх сурвалжийн анхны бичлэг: OSM-д { tags, ts }, Overture-д { operating_status }, брэндэд CSV мөр. */
  raw: unknown;
  /** Энэ эх сурвалжийн сүүлийн татлагад ороогүй (seen_at нь тухайн эх сурвалжийн хамгийн сүүлийн seen_at-аас 1+ өдөр хоцорсон). */
  stale: boolean;
}

export interface StatusInput {
  name: string;
  sources: StatusSource[];
  lastReviewAt: Date | null;
  reports: { closed: number; open: number; lastClosedAt: Date | null };
  /** Брэндийн нэртэй салбар боловч тухайн брэндийн албан ёсны жагсаалтад ойролцоо салбар алга. */
  notInBrandList: boolean;
  /** Утас, вэб, цагийн хуваарь аль нь ч алга: "хуучин" дохиог зөвхөн ийм нимгэн бичлэгт хэрэглэнэ. */
  thin: boolean;
  /** Ижил нэртэй 3+ газар (сүлжээ: Петровис, Шунхлай ...) эсвэл брэндийн салбар: сүлжээ олон жил засваргүй ч ажилладаг. */
  chain: boolean;
  now: Date;
}

export interface StatusResult {
  status: PlaceStatus;
  reason: string;
}

const DAY = 86_400_000;
/** Сүүлийн 90 хоногт review авсан газар ажиллаж байна гэж үзнэ. */
export const RECENT_REVIEW_DAYS = 90;
/** OSM-д 6 жилээс дээш засвар ороогүй, өөр эх сурвалжгүй газар → баталгаагүй. */
export const OLD_OSM_EDIT_YEARS = 6;
/** Overture-ийн итгэлцүүр ("газар байгаа магадлал") үүнээс бага, ганц эх сурвалжтай → баталгаагүй. */
export const WEAK_CONFIDENCE = 0.6;

/** Нэрэнд "хаагдсан" гэж бичсэн (OSM-д хүмүүс ингэж тэмдэглэдэг). Skeleton биш: кирилл ба латин хоёуланг шалгана. */
const CLOSED_NAME =
  /(хаагдсан|хаасан|түр хаалттай|нүүсэн|үйл ажиллагаа зогс|\bclosed\b|permanently closed|\bmoved\b|\(old\)|хуучин байр)/i;

/**
 * Монголд үйл ажиллагаагаа зогсоосон сүлжээ. Эх сурвалж (OSM, Overture) хуучин салбаруудыг одоо ч агуулдаг.
 * Circle K: 12 салбарыг CU 2022 онд шилжүүлэн авсан (ikon.mn/n/2hni), эзэмшигч 2026-12-22 "хаагдаад удаж байна" гэсэн.
 */
const DEFUNCT_BRANDS = [/^\s*circle\s*-?\s*k\b/i, /^\s*сёркл\s*к/i, /^\s*сиркл\s*к/i];

export function defunctBrand(name: string): boolean {
  return DEFUNCT_BRANDS.some((re) => re.test(name));
}

export function closedByName(name: string): boolean {
  return CLOSED_NAME.test(name);
}

const PAST_DATE = (v: string, now: Date) => {
  const m = v.match(/^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?/);
  if (!m) return false;
  const d = Date.UTC(Number(m[1]), Number(m[2] ?? 12) - 1, Number(m[3] ?? 28));
  return d < now.getTime();
};

/** OSM-ийн "амьдралын мөчлөг"-ийн tag: disused / abandoned / was: / end_date өнгөрсөн / opening_hours=closed / shop=vacant. */
export function osmClosedTag(tags: Record<string, string> | undefined, now: Date): string | null {
  if (!tags) return null;
  if (tags.disused === "yes" || tags.abandoned === "yes") return "osm_disused";
  if (tags.shop === "vacant" || tags.amenity === "vacant") return "osm_vacant";
  const oh = (tags.opening_hours ?? "").trim().toLowerCase();
  if (oh === "closed" || oh === "off") return "osm_opening_hours_closed";
  if (tags.end_date && PAST_DATE(tags.end_date, now)) return "osm_end_date";
  if (Object.keys(tags).some((k) => /^(disused|abandoned|was|demolished|removed|razed):/.test(k)))
    return "osm_lifecycle_prefix";
  return null;
}

const asObj = (v: unknown): Record<string, unknown> | null =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;

/** Эх сурвалж өөрөө "хаагдсан" гэж тэмдэглэсэн эсэх. */
export function sourceClosed(s: StatusSource, now: Date): string | null {
  const raw = asObj(s.raw);
  if (!raw) return null;
  const tags = asObj(raw.tags) as Record<string, string> | null;
  const osm = osmClosedTag(tags ?? undefined, now);
  if (osm) return osm;
  const op = raw.operating_status;
  if (op === "permanently_closed" || op === "temporarily_closed") return `overture_${op}`;
  return null;
}

/** Foursquare хаагдсан гэж тэмдэглэсэн. Өөр эх сурвалжтай газрыг нуухад хангалтгүй: огноо нь буруу байх нь бий (decision 0029). */
function foursquareClosed(s: StatusSource): boolean {
  if (kindOf(s.source) !== "foursquare") return false;
  const raw = asObj(s.raw);
  return (
    !!raw?.date_closed ||
    String(raw?.unresolved_flags ?? "")
      .split("|")
      .includes("closed")
  );
}

/** OSM бичлэгийн сүүлийн засварын огноо (Overpass "out meta"-ийн timestamp). */
function osmEditedAt(s: StatusSource): Date | null {
  const ts = asObj(s.raw)?.ts;
  if (typeof ts !== "string") return null;
  const d = new Date(ts);
  return Number.isNaN(d.getTime()) ? null : d;
}

const kindOf = (source: string) =>
  source.startsWith("brand:") || source === "test-brand"
    ? "brand"
    : source === "overture" || source === "test-overture"
      ? "overture"
      : source === "foursquare" || source === "test-foursquare"
        ? "foursquare"
        : source === "user"
          ? "user"
          : "osm";

/**
 * Дүрмийн дараалал (эхний таарсан нь хүчинтэй):
 * 1. Сүүлийн 90 хоногийн review нь сүүлийн "хаагдсан" мэдэгдлээс шинэ → open.
 * 2. 3+ хүн "хаагдсан" гэж, "ажиллаж байна"-аас олон → closed; 2 хүн → likely_closed.
 * 3. Нэрэнд "хаагдсан", Монголоос гарсан сүлжээ (Circle K), эсвэл эх сурвалжийн tag → closed.
 * 4. Брэндийн салбар боловч албан ёсны жагсаалтад алга → likely_closed.
 * 5. Бүх эх сурвалжийн сүүлийн татлагад ороогүй → unverified (нуухгүй: import-ийн шүүлтээс гарсан ч байж болно, PC 2026-12-22).
 * 6. 1 хүн "хаагдсан" гэсэн → unverified (нэг хүн газрыг нууж чадахгүй).
 * 7. Foursquare (decision 0029): зөвхөн тэнд байгаа → unverified; хаагдсан тэмдэглэгээтэй бол өөр эх сурвалжтай газар
 *    unverified, зөвхөн Foursquare-д байгаа нь likely_closed. "Ажиллаж байна" мэдэгдэл, жилийн доторх review давамгай.
 * 8. Ганц эх сурвалж, сүүлийн жилд review-гүй, утас/вэб/цаггүй, сүлжээ биш, мөн Overture итгэлцүүр < 0.6 эсвэл
 *    OSM 6+ жил засваргүй → unverified. (PC: зөвхөн "6 жил" дохиогоор DB-ийн тал нь доош орж, Петровис ч орсон.)
 */
export function decideStatus(i: StatusInput): StatusResult {
  const now = i.now.getTime();
  const recentReview = i.lastReviewAt && now - i.lastReviewAt.getTime() <= RECENT_REVIEW_DAYS * DAY;
  if (recentReview && (!i.reports.lastClosedAt || i.lastReviewAt! > i.reports.lastClosedAt))
    return { status: "open", reason: "recent_review" };

  const netClosed = i.reports.closed - i.reports.open;
  if (i.reports.closed >= 3 && netClosed > 0) return { status: "closed", reason: "user_reports" };
  if (i.reports.closed >= 2 && netClosed > 0) return { status: "likely_closed", reason: "user_reports" };

  if (closedByName(i.name)) return { status: "closed", reason: "name_marker" };
  if (defunctBrand(i.name)) return { status: "closed", reason: "brand_defunct" };
  for (const s of i.sources) {
    const r = sourceClosed(s, i.now);
    if (r) return { status: "closed", reason: r };
  }

  if (i.notInBrandList) return { status: "likely_closed", reason: "not_in_brand_list" };
  const external = i.sources.filter((s) => kindOf(s.source) !== "user");
  if (external.length && external.every((s) => s.stale)) return { status: "unverified", reason: "gone_from_source" };

  if (i.reports.closed >= 1 && netClosed > 0) return { status: "unverified", reason: "user_report" };

  const reviewedThisYear = i.lastReviewAt && now - i.lastReviewAt.getTime() <= 365 * DAY;
  const foursquare = i.sources.filter((s) => kindOf(s.source) === "foursquare");
  const others = i.sources.filter((s) => kindOf(s.source) !== "foursquare");
  if (foursquare.length && !reviewedThisYear && i.reports.open === 0) {
    // Нэг газарт хаагдсан ба нээлттэй хоёр мөр таарвал (хуучин ба шинэ бичлэг) нээлттэйг нь дагана.
    const closed = foursquare.every(foursquareClosed);
    if (!others.length)
      return closed
        ? { status: "likely_closed", reason: "foursquare_closed" }
        : { status: "unverified", reason: "foursquare_only" };
    if (closed && !others.some((s) => kindOf(s.source) === "brand"))
      return { status: "unverified", reason: "foursquare_closed" };
  }
  if (others.length === 1 && !reviewedThisYear && i.reports.open === 0 && i.thin && !i.chain) {
    const s = others[0]!;
    const k = kindOf(s.source);
    if (k === "overture" && s.confidence != null && s.confidence < WEAK_CONFIDENCE)
      return { status: "unverified", reason: "weak_confidence" };
    const edited = k === "osm" ? osmEditedAt(s) : null;
    if (edited && now - edited.getTime() > OLD_OSM_EDIT_YEARS * 365 * DAY)
      return { status: "unverified", reason: "old_osm_edit" };
  }
  return { status: "open", reason: "ok" };
}

/** Сүлжээг танихад хасах ерөнхий үгс (skeleton хэлбэрээр). */
const CHAIN_NOISE = new Set([
  "atm",
  "bank",
  "banki",
  "salbar",
  "branch",
  "shts",
  "gas",
  "station",
  "hhk",
  "llc",
  "tootsoonii",
  "tov",
  "emiin",
  "san",
  "r",
]);

/**
 * Сүлжээний түлхүүр: латинчилж (skeleton), ерөнхий үг, тоог хасаад, давхар үсгийг нэгтгэж залгасан эхний 5 үсэг.
 * "Хаан банк" / "Khan bank" / "Хаанбанк" / "khaan bank ATM" → "han"; "Синчи Ойл ШТС" / "Синчи-Ойл" → "sinch".
 */
export function chainKey(name: string): string | null {
  const joined = skeleton(name)
    .split(" ")
    .filter((w) => w && !CHAIN_NOISE.has(w) && !/^\d+$/.test(w))
    .join("")
    .replace(/bank$/, "")
    .replace(/(.)\1+/g, "$1");
  return joined.length >= 3 ? joined.slice(0, 5) : null;
}

/** Брэндийн салбарын нэр ("... салбар", "branch", "тооцооны төв", "ATM"): төв оффис, дэлгүүрийг хамруулахгүй. */
export const BRANCH_NAME = /(салбар|branch|тооцооны төв|\batm\b|теллер)/i;

/** Хэрэглэгчид харуулах тайлбар (газрын хуудас). */
export const STATUS_LABEL: Record<PlaceStatus, string | null> = {
  open: null,
  unverified: "Мэдээлэл баталгаажаагүй",
  likely_closed: "Хаагдсан байж магадгүй",
  closed: "Хаагдсан",
};

/** Сүүлийн хэдэн хоногийн review газар ажиллаж байгааг "баталгаажуулна" (decision 0028). */
export const VERIFIED_REVIEW_DAYS = 180;

export interface VerifiedInput {
  status: PlaceStatus;
  lastReviewAt: Date | null;
  reports: { closed: number; open: number };
  sources: StatusSource[];
  hasPhone: boolean;
  now: Date;
}

/**
 * Газар ажиллаж байгааг батлах дохио (decision 0028). Аль нь ч үгүй бол null: chat "залгаж лавлаарай" гэж тэмдэглэнэ.
 * 1. Сүүлийн 180 хоногт review. 2. "Ажиллаж байна" мэдэгдэл "хаагдсан"-аас олон. 3. Компанийн албан ёсны салбарын жагсаалт.
 * 4. Хоёр өөр гадаад эх сурвалж (OSM + Overture) ба утастай. Foursquare тооцогдохгүй: олон мөр нь хуучин (decision 0029).
 */
export function decideVerified(i: VerifiedInput): string | null {
  if (i.status !== "open") return null;
  if (i.lastReviewAt && i.now.getTime() - i.lastReviewAt.getTime() <= VERIFIED_REVIEW_DAYS * DAY)
    return "recent_review";
  if (i.reports.open > 0 && i.reports.open > i.reports.closed) return "user_open";
  if (i.sources.some((s) => kindOf(s.source) === "brand")) return "brand_list";
  const kinds = new Set(i.sources.map((s) => kindOf(s.source)).filter((k) => k !== "user" && k !== "foursquare"));
  if (kinds.size >= 2 && i.hasPhone) return "multi_source_contact";
  return null;
}
