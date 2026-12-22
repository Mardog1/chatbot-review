import assert from "node:assert/strict";
import { test } from "node:test";
import { brandNameMatch } from "../src/modules/places/merge.js";

// Брэндийн салбарыг OSM/Overture-ийн нэртэй тааруулах (decision 0018, PC дээрх DRY_RUN-д 155-аас 80 нь л таарсан).
test("brandNameMatch: нөхцөл, дундах брэнд, латин/кирилл таарна; өөр үг таарахгүй", () => {
  const state = ["Төрийн банк", "State Bank", "Turiin bank"];
  const tdb = ["ХХБ", "TDB", "Худалдаа хөгжлийн банк"];
  const xac = ["Хас банк", "ХасБанк", "XacBank"];
  assert.ok(brandNameMatch("Төрийн банк Баянгол салбар", state));
  assert.ok(brandNameMatch("Төрийн банкны салбар", state));
  assert.ok(brandNameMatch("Turiin Bank", state));
  assert.ok(brandNameMatch("Сансар ХХБ", tdb));
  assert.ok(brandNameMatch("ХХБ-ны Сансар салбар", tdb));
  assert.ok(brandNameMatch("TDB Sansar", tdb));
  assert.ok(brandNameMatch("Хас Банк, Ард Салбар", xac));
  assert.ok(brandNameMatch("XacBank -Niseh Branch", xac));
  assert.ok(brandNameMatch("Скайтел салбар", ["Скайтел", "Skytel"]));
  assert.ok(brandNameMatch("SKYtel", ["Скайтел", "Skytel"]));
  assert.ok(!brandNameMatch("Хасбаатар дэлгүүр", xac));
  assert.ok(!brandNameMatch("Төрийн ордон", state));
  assert.ok(!brandNameMatch("Голомт банк", state));
});
