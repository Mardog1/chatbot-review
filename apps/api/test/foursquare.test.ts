import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { test } from "node:test";
import { parseCsv } from "../src/modules/places/branches.js";
import { decideStatus, decideVerified, type StatusInput, type StatusSource } from "../src/modules/places/status.js";
import { foursquareToInput, prepareFoursquare } from "../src/scripts/foursquare-rules.js";

const now = new Date("2026-12-22T00:00:00Z");
const row = (over: Record<string, string> = {}): Record<string, string> => ({
  fsq_place_id: "a1",
  name: "Тест Кофе",
  latitude: "47.9181",
  longitude: "106.9172",
  address: "",
  tel: "7711 2233",
  website: "",
  date_created: "2020-01-01",
  date_refreshed: "2026-05-06",
  date_closed: "",
  fsq_category_labels: "Dining and Drinking > Cafe, Coffee, and Tea House > Coffee Shop",
  unresolved_flags: "",
  ...over,
});
const category = (label: string, name = "Тест") => {
  const r = foursquareToInput(row({ name, fsq_category_labels: label }));
  return typeof r === "string" ? r : r.category;
};

test("foursquareToInput: ангилал, лиценз, утас", () => {
  const p = foursquareToInput(row());
  assert.ok(typeof p !== "string");
  assert.equal(p.category, "cafe");
  assert.equal(p.license, "Apache-2.0");
  assert.equal(p.source, "foursquare");
  assert.equal(p.phone, "7711 2233");
  assert.equal(category("Dining and Drinking > Bar > Karaoke Bar"), "karaoke");
  assert.equal(category("Arts and Entertainment > Bowling Alley"), "leisure");
  assert.equal(category("Dining and Drinking > Restaurant > Asian Restaurant"), "food");
  assert.equal(category("Travel and Transportation > Lodging > Hotel"), "category");
});

test("foursquareToInput: хуучин, тэмдэглэгээтэй, гарсан сүлжээ, хаагдсан нэрийг авахгүй", () => {
  assert.equal(foursquareToInput(row({ date_refreshed: "2015-01-01" })), "old");
  assert.equal(foursquareToInput(row({ unresolved_flags: "duplicate" })), "flagged");
  assert.equal(foursquareToInput(row({ unresolved_flags: "doesnt_exist" })), "flagged");
  assert.equal(foursquareToInput(row({ name: "Circle K 12" })), "closedName");
  assert.equal(foursquareToInput(row({ name: "Кофе (хаагдсан)" })), "closedName");
});

test("prepareFoursquare: хаагдсан мөр тусдаа, давхардлаас сүүлд шинэчлэгдсэн нь үлдэнэ", () => {
  const plan = prepareFoursquare([
    row({ fsq_place_id: "old", date_refreshed: "2024-01-01" }),
    row({ fsq_place_id: "new", latitude: "47.9182" }),
    row({ fsq_place_id: "date", date_closed: "2025-01-01" }),
    row({ fsq_place_id: "flag", unresolved_flags: "closed" }),
  ]);
  assert.deepEqual(
    plan.open.map((x) => x.sourceId),
    ["new"],
  );
  assert.deepEqual(
    plan.closed.map((x) => x.sourceId),
    ["date", "flag"],
  );
  assert.equal(plan.skipped.duplicate, 1);
});

const fsq = (raw: Record<string, string> = {}): StatusSource => ({
  source: "foursquare",
  confidence: null,
  raw,
  stale: false,
});
const other = (source: string): StatusSource => ({ source, confidence: 0.9, raw: {}, stale: false });
const status = (sources: StatusSource[], over: Partial<StatusInput> = {}) =>
  decideStatus({
    name: "Тест кафе",
    sources,
    lastReviewAt: null,
    reports: { closed: 0, open: 0, lastClosedAt: null },
    notInBrandList: false,
    thin: false,
    chain: false,
    now,
    ...over,
  }).status;

test("decideStatus: зөвхөн Foursquare-д байгаа газар шалгаагүй, хэрэглэгчийн баталгаа давамгай", () => {
  assert.equal(status([fsq()]), "unverified");
  assert.equal(status([fsq(), other("osm")]), "open");
  assert.equal(status([fsq()], { lastReviewAt: new Date("2026-06-01") }), "open");
  assert.equal(status([fsq()], { reports: { closed: 0, open: 1, lastClosedAt: null } }), "open");
});

test("decideStatus: Foursquare хаагдсан гэвэл өөр эх сурвалжтай газрыг нуухгүй, доош оруулна", () => {
  const closed = fsq({ date_closed: "2025-01-01" });
  assert.equal(status([closed, other("overture")]), "unverified");
  assert.equal(status([fsq({ unresolved_flags: "closed" }), other("osm")]), "unverified");
  assert.equal(status([closed, other("brand:tdbm.mn")]), "open");
  assert.equal(status([closed, fsq(), other("osm")]), "open");
  assert.equal(status([closed]), "likely_closed");
});

test("decideStatus: Foursquare нэмэгдсэнээр сул Overture бичлэг баталгаажихгүй", () => {
  assert.equal(status([{ ...other("overture"), confidence: 0.5 }, fsq()], { thin: true }), "unverified");
});

test("decideVerified: Foursquare-ийг бие даасан баталгаанд тооцохгүй", () => {
  const verified = (sources: StatusSource[]) =>
    decideVerified({
      status: "open",
      lastReviewAt: null,
      reports: { closed: 0, open: 0 },
      sources,
      hasPhone: true,
      now,
    });
  assert.equal(verified([other("overture"), fsq()]), null);
  assert.equal(verified([other("overture"), other("osm"), fsq()]), "multi_source_contact");
});

test("data/foursquare-ub.csv: email багана, хувийн газар байхгүй", async () => {
  const rows = parseCsv(await readFile(join(import.meta.dirname, "..", "data", "foursquare-ub.csv"), "utf8"));
  assert.ok(rows.length > 1000);
  assert.ok(!Object.keys(rows[0]!).some((k) => /mail/i.test(k)));
  assert.ok(!rows.some((r) => r.unresolved_flags!.includes("privatevenue")));
  assert.ok(rows.every((r) => r.fsq_place_id && r.name));
});
