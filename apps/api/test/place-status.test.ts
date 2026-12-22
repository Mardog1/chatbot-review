import assert from "node:assert/strict";
import { test } from "node:test";
import {
  chainKey,
  closedByName,
  decideStatus,
  decideVerified,
  defunctBrand,
  osmClosedTag,
  type StatusInput,
} from "../src/modules/places/status.js";
import { missingFromBrandList } from "../src/modules/places/status-service.js";

const now = new Date("2026-12-21T00:00:00Z");
const daysAgo = (d: number) => new Date(now.getTime() - d * 86_400_000);
const base = (over: Partial<StatusInput> = {}): StatusInput => ({
  name: "Тест кафе",
  sources: [{ source: "osm", confidence: null, raw: { tags: {}, ts: daysAgo(100).toISOString() }, stale: false }],
  lastReviewAt: null,
  reports: { closed: 0, open: 0, lastClosedAt: null },
  notInBrandList: false,
  thin: true,
  chain: false,
  now,
  ...over,
});

test("closedByName: нэрэнд хаагдсан гэсэн тэмдэглэгээ", () => {
  for (const n of ["Номин (хаагдсан)", "Cafe Bene - CLOSED", "Түр хаалттай Хаус", "Мисс кафе нүүсэн"])
    assert.ok(closedByName(n), n);
  for (const n of ["Closet бутик", "Хаан банк", "Moveit фитнес"]) assert.ok(!closedByName(n), n);
});

test("osmClosedTag: disused, end_date, opening_hours=closed, lifecycle prefix", () => {
  assert.equal(osmClosedTag({ disused: "yes" }, now), "osm_disused");
  assert.equal(osmClosedTag({ opening_hours: "closed" }, now), "osm_opening_hours_closed");
  assert.equal(osmClosedTag({ end_date: "2024-05" }, now), "osm_end_date");
  assert.equal(osmClosedTag({ end_date: "2030" }, now), null);
  assert.equal(osmClosedTag({ "was:amenity": "cafe" }, now), "osm_lifecycle_prefix");
  assert.equal(osmClosedTag({ shop: "vacant" }, now), "osm_vacant");
  assert.equal(osmClosedTag({ amenity: "cafe", opening_hours: "Mo-Fr 09:00-18:00" }, now), null);
});

test("decideStatus: хэвийн газар open", () => {
  assert.deepEqual(decideStatus(base()), { status: "open", reason: "ok" });
});

test("decideStatus: нэг хүний мэдэгдэл нууж чадахгүй, 2 → нууна, 3 → хаагдсан", () => {
  const r = (closed: number, open = 0) =>
    decideStatus(base({ reports: { closed, open, lastClosedAt: daysAgo(1) } })).status;
  assert.equal(r(1), "unverified");
  assert.equal(r(2), "likely_closed");
  assert.equal(r(3), "closed");
  assert.equal(r(2, 2), "open");
});

test("decideStatus: мэдэгдлээс хойшхи шинэ review нээнэ, хуучин review нээхгүй", () => {
  const reports = { closed: 3, open: 0, lastClosedAt: daysAgo(10) };
  assert.equal(decideStatus(base({ reports, lastReviewAt: daysAgo(2) })).status, "open");
  assert.equal(decideStatus(base({ reports, lastReviewAt: daysAgo(20) })).status, "closed");
});

test("decideStatus: эх сурвалжийн tag, нэр, татлагаас унасан, брэндийн жагсаалт", () => {
  const tagged = base({
    sources: [{ source: "osm", confidence: null, raw: { tags: { disused: "yes" } }, stale: false }],
  });
  assert.deepEqual(decideStatus(tagged), { status: "closed", reason: "osm_disused" });
  assert.equal(decideStatus(base({ name: "Кафе (хаагдсан)" })).reason, "name_marker");
  const stale = base({
    sources: [
      { source: "osm", confidence: null, raw: null, stale: true },
      { source: "overture", confidence: 0.9, raw: null, stale: true },
    ],
  });
  assert.deepEqual(decideStatus(stale), { status: "unverified", reason: "gone_from_source" });
  const oneFresh = base({
    sources: [
      { source: "osm", confidence: null, raw: null, stale: true },
      { source: "overture", confidence: 0.9, raw: null, stale: false },
    ],
  });
  assert.equal(decideStatus(oneFresh).status, "open");
  assert.deepEqual(decideStatus(base({ notInBrandList: true })), {
    status: "likely_closed",
    reason: "not_in_brand_list",
  });
});

test("decideStatus: ганц сул эх сурвалж баталгаагүй, хоёр эх сурвалж эсвэл review баталгаатай", () => {
  const weak = { source: "overture", confidence: 0.52, raw: null, stale: false };
  assert.deepEqual(decideStatus(base({ sources: [weak] })), { status: "unverified", reason: "weak_confidence" });
  assert.equal(decideStatus(base({ sources: [weak], lastReviewAt: daysAgo(200) })).status, "open");
  const old = { source: "osm", confidence: null, raw: { tags: {}, ts: "2017-03-01T00:00:00Z" }, stale: false };
  assert.deepEqual(decideStatus(base({ sources: [old] })), { status: "unverified", reason: "old_osm_edit" });
  assert.equal(decideStatus(base({ sources: [old, { ...weak, confidence: 0.9 }] })).status, "open");
  // Утас/вэб/цагтай эсвэл сүлжээ (Петровис) бол хуучин засвар дангаараа доош оруулахгүй.
  assert.equal(decideStatus(base({ sources: [old], thin: false })).status, "open");
  assert.equal(decideStatus(base({ sources: [old], chain: true })).status, "open");
  assert.equal(decideStatus(base({ sources: [weak], thin: false })).status, "open");
});

test("chainKey: нэрийн хувилбарууд нэг сүлжээ", () => {
  const k = chainKey("Хаан банк");
  for (const n of ["Khan bank", "Хаанбанк", "khaan bank ATM", "Khaanbank ATM", "АТМ Хаан банк", "Хаан банк 5-р салбар"])
    assert.equal(chainKey(n), k, n);
  assert.equal(chainKey("Синчи Ойл ШТС"), chainKey("Синчи-Ойл ШТС"));
  assert.equal(chainKey("Khudaldaa Khegjiliin bank ATM"), chainKey("Hudaldaa Hogjiliin Bank ATM"));
  assert.notEqual(chainKey("Голомт банк"), k);
  assert.equal(chainKey("АТМ"), null);
});

test("defunctBrand: Монголоос гарсан Circle K хаагдсан, сүлжээ биш үг хамаарахгүй", () => {
  for (const n of ["Circle K", "Circle-K Зайсан", "circle k 24", "Сёркл К"]) assert.ok(defunctBrand(n), n);
  for (const n of ["Circle Fitness", "CU Зайсан", "GS25"]) assert.ok(!defunctBrand(n), n);
  assert.deepEqual(decideStatus(base({ name: "Circle K Сансар" })), { status: "closed", reason: "brand_defunct" });
});

test("decideVerified: шинэ review, 'ажиллаж байна', брэнд, 2 эх сурвалж + утас; хаагдсан бол үгүй", () => {
  const v = (over: Partial<Parameters<typeof decideVerified>[0]> = {}) =>
    decideVerified({
      status: "open",
      lastReviewAt: null,
      reports: { closed: 0, open: 0 },
      sources: [{ source: "osm", confidence: null, raw: null, stale: false }],
      hasPhone: false,
      now,
      ...over,
    });
  assert.equal(v(), null);
  assert.equal(v({ lastReviewAt: daysAgo(30) }), "recent_review");
  assert.equal(v({ lastReviewAt: daysAgo(400) }), null);
  assert.equal(v({ reports: { closed: 0, open: 1 } }), "user_open");
  assert.equal(v({ reports: { closed: 1, open: 1 } }), null);
  assert.equal(v({ sources: [{ source: "brand:tdbm.mn", confidence: null, raw: null, stale: false }] }), "brand_list");
  const two = [
    { source: "osm", confidence: null, raw: null, stale: false },
    { source: "overture", confidence: 0.8, raw: null, stale: false },
  ];
  assert.equal(v({ sources: two }), null);
  assert.equal(v({ sources: two, hasPhone: true }), "multi_source_contact");
  assert.equal(v({ status: "unverified", lastReviewAt: daysAgo(1) }), null);
});

test("missingFromBrandList: ATM-ийг брэндийн жагсаалтад байхгүй гэдгээр нуухгүй (decision 0030)", () => {
  const far = Array.from({ length: 12 }, (_, i) => ({ lat: 47.95 + i * 0.001, lng: 106.95, atm: false }));
  const byBrand = new Map([["statebank.mn", [...far, ...far.map((x) => ({ ...x, atm: true }))]]]);
  const at = { kind: null, category: "bank", lat: 47.9, lng: 106.9 };
  assert.equal(missingFromBrandList({ ...at, name: "Төрийн банк Тест салбар" }, [], byBrand), true);
  assert.equal(missingFromBrandList({ ...at, name: "turiin bank ATM" }, [], byBrand), false);
  assert.equal(missingFromBrandList({ ...at, name: "Төрийн банк АТМ-6" }, [], byBrand), false);
  assert.equal(missingFromBrandList({ ...at, name: "Төрийн банк Тест салбар", kind: "atm" }, [], byBrand), false);
  // Ойрхон албан салбар байвал, эсвэл жагсаалт дутуу бол нуухгүй.
  assert.equal(
    missingFromBrandList({ ...at, name: "Төрийн банк Тест салбар", lat: 47.95, lng: 106.95 }, [], byBrand),
    false,
  );
  assert.equal(missingFromBrandList({ ...at, name: "Төрийн банк Тест салбар" }, [], new Map()), false);
});
