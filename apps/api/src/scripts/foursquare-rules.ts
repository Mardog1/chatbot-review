// Foursquare OS Places-ийн мөрийг манай ангилал, PlaceInput руу буулгах дүрэм (decision 0029). Цэвэр функц.
import { normalizeAddress, normalizePhone } from "../modules/places/normalize.js";
import type { Category, PlaceInput } from "../modules/places/service.js";
import { closedByName, defunctBrand } from "../modules/places/status.js";
import { dedupeOverture, dropPiledPoints, overtureCategory, overtureKind, safeWebsite } from "./overture-rules.js";

export const FOURSQUARE_COLUMNS = [
  "fsq_place_id",
  "name",
  "latitude",
  "longitude",
  "address",
  "tel",
  "website",
  "date_created",
  "date_refreshed",
  "date_closed",
  "fsq_category_labels",
  "unresolved_flags",
] as const;

/** Үүнээс өмнө шинэчлэгдсэн мөрийг авахгүй: идэвхтэй мөрийн талаас илүү нь 2010-аад оных. */
export const MIN_REFRESHED = "2023-01-01";
const ATTRIBUTION = "Foursquare Open Source Places (Apache-2.0)";

/**
 * Foursquare ангилал → Overture basic_category: нэрээр шалгадаг дүрмийг (overtureCategory) давтахгүй ашиглана.
 * Эхний таарсан нь хүчинтэй. `force` бол нэрийн дүрэмгүйгээр шууд манай ангилал.
 */
const RULES: { re: RegExp; basic: string; force?: Category }[] = [
  { re: /Karaoke/, basic: "karaoke_box", force: "karaoke" },
  { re: /Internet Cafe|Gaming Cafe/, basic: "internet_cafe", force: "game" },
  { re: /Bowling Alley/, basic: "bowling_alley", force: "leisure" },
  { re: /Pool Hall/, basic: "billiards", force: "leisure" },
  { re: /Go Kart/, basic: "karting", force: "leisure" },
  { re: /Escape Room/, basic: "escape_game", force: "leisure" },
  { re: /> Arcade/, basic: "arcade" },
  { re: /Amusement Park|Water Park/, basic: "amusement_park" },
  { re: /Playground/, basic: "playground" },
  { re: /Golf/, basic: "golf_course" },
  { re: /Cafe, Coffee, and Tea House|Bakery|Dessert Shop|Juice Bar/, basic: "cafe" },
  { re: /Dining and Drinking > Bar|Brewery/, basic: "bar" },
  { re: /Night Club/, basic: "dance_club" },
  { re: /Fast Food/, basic: "fast_food_restaurant" },
  { re: /^Dining and Drinking/, basic: "restaurant" },
  { re: /Movie Theater/, basic: "movie_theater" },
  { re: /Fuel Station/, basic: "gas_station" },
  { re: /Pharmacy|Drugstore/, basic: "pharmacy_and_drug_store" },
  { re: /Health and Beauty Service/, basic: "personal_or_beauty_service" },
  { re: /Swimming Pool|Gym Pool/, basic: "swimming_pool" },
  { re: /Gym and Studio|Yoga Studio|Skating Rink/, basic: "gym" },
  { re: /Veterinar|Pet Service|Pet Grooming/, basic: "animal_or_pet_service" },
  { re: /Dentist/, basic: "dental_clinic" },
  { re: /^Health and Medicine > Hospital/, basic: "hospital" },
  { re: /^Health and Medicine/, basic: "outpatient_care_facility" },
  { re: /Car Dealership/, basic: "vehicle_dealer" },
  { re: /Automotive Service/, basic: "automotive_service" },
  { re: /\bATM\b/, basic: "atm" },
  { re: /Banking and Finance/, basic: "bank_or_credit_union" },
  { re: /Laundry|Laundromat|Dry Cleaner/, basic: "laundry_service" },
  { re: /Post Office|Shipping/, basic: "shipping_or_delivery_service" },
  { re: /Convenience Store/, basic: "convenience_store" },
  { re: /Supermarket|Grocery Store/, basic: "food_and_beverage_store" },
  { re: /Electronics/, basic: "electronics_store" },
  { re: /^Retail/, basic: "retail" },
];

export type FoursquareSkip = "category" | "old" | "flagged" | "closedName" | "badName";
export type FoursquareInput = PlaceInput & { confidence: number; raw: Record<string, string> };

/** Foursquare өөрөө хаагдсан гэж тэмдэглэсэн: огноотой, эсвэл шалгагдаагүй "closed" тэмдэглэгээ. */
export const isClosedRow = (r: Record<string, string>) =>
  !!r.date_closed || (r.unresolved_flags ?? "").split("|").includes("closed");

export function foursquareToInput(r: Record<string, string>): FoursquareInput | FoursquareSkip {
  const name = (r.name ?? "").trim();
  if (name.length < 2) return "badName";
  const closed = isClosedRow(r);
  if ((r.date_refreshed ?? "") < MIN_REFRESHED && (r.date_closed ?? "") < MIN_REFRESHED) return "old";
  // duplicate, delete, doesnt_exist ...: баталгаажаагүй ч шинээр нэмэхэд эргэлзээтэй.
  if (!closed && r.unresolved_flags) return "flagged";
  if (closedByName(name) || defunctBrand(name)) return "closedName";

  const labels = (r.fsq_category_labels ?? "").split("|").filter(Boolean);
  const rule = labels.map((l) => RULES.find((x) => x.re.test(l))).find(Boolean);
  if (!rule) return "category";
  const probe = {
    name,
    basicCategory: rule.basic,
    hierarchy: labels[0]?.startsWith("Retail") ? ["shopping"] : [],
  };
  const category = rule.force ?? overtureCategory(probe);
  if (!category) return "category";
  return {
    source: "foursquare",
    sourceId: r.fsq_place_id!,
    name,
    category,
    lat: Number(r.latitude),
    lng: Number(r.longitude),
    address: normalizeAddress(r.address || null),
    phone: normalizePhone(r.tel),
    website: safeWebsite(r.website || null),
    attribution: ATTRIBUTION,
    kind: rule.force ? rule.basic : overtureKind(probe),
    license: "Apache-2.0",
    confidence: 0,
    raw: r,
  };
}

export interface FoursquarePlan {
  open: FoursquareInput[];
  /** Одоо байгаа газартай таарвал л "шалгах" дохио болно; шинээр нэмэгдэхгүй. */
  closed: FoursquareInput[];
  skipped: Record<string, number>;
}

/** Бүх CSV мөрийг шүүж, овоорсон цэг, Foursquare доторх давхардлыг хасна. */
export function prepareFoursquare(rows: Record<string, string>[]): FoursquarePlan {
  const skipped: Record<string, number> = {};
  const skip = (why: string, n = 1) => {
    skipped[why] = (skipped[why] ?? 0) + n;
  };
  const open: FoursquareInput[] = [];
  const closed: FoursquareInput[] = [];
  for (const r of rows) {
    const x = foursquareToInput(r);
    if (typeof x === "string") skip(x);
    else (isClosedRow(r) ? closed : open).push(x);
  }
  const located = dropPiledPoints(open);
  // dedupeOverture нь confidence өндрийг үлдээдэг: сүүлд шинэчлэгдсэнийг нь үлдээнэ.
  const newestFirst = located
    .sort((a, b) => (a.raw.date_refreshed! < b.raw.date_refreshed! ? 1 : -1))
    .map((r, i) => ({ ...r, address: r.address ?? null, confidence: -i }));
  const unique = dedupeOverture(newestFirst);
  if (open.length - located.length) skip("piled", open.length - located.length);
  if (located.length - unique.length) skip("duplicate", located.length - unique.length);
  return { open: unique, closed, skipped };
}
