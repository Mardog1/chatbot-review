import assert from "node:assert/strict";
import { test } from "node:test";
import { safeNext } from "../../web/lib/api.js";
import { PC_GAME_NAME } from "../src/scripts/name-rules.js";
import { httpUrl } from "../src/scripts/overture-rules.js";

test("httpUrl: зөвхөн http(s) холбоос, схемгүйд https нэмнэ", () => {
  assert.equal(httpUrl("www.khaan.mn"), "https://www.khaan.mn/");
  assert.equal(httpUrl("khaan.mn:8080/a"), "https://khaan.mn:8080/a");
  assert.equal(httpUrl("http://a.mn; http://b.mn"), "http://a.mn/");
  assert.equal(httpUrl("javascript:alert(1)"), null);
  assert.equal(httpUrl("  "), null);
  assert.equal(httpUrl(undefined), null);
});

test("PC_GAME_NAME: PC нь бүтэн үгээр", () => {
  for (const name of ["Infinity PC", "PC Zone", "Mega esport", "Интернет кафе"])
    assert.ok(PC_GAME_NAME.test(name), name);
  for (const name of ["Bowling City", "Upcoming park"]) assert.ok(!PC_GAME_NAME.test(name), name);
});

test("safeNext: зөвхөн дотоод зам", () => {
  assert.equal(safeNext("/chat"), "/chat");
  assert.equal(safeNext("/places/1?from=chat#x"), "/places/1?from=chat#x");
  for (const bad of [
    null,
    "",
    "chat",
    "https://evil.com",
    "//evil.com",
    "/\\evil.com",
    "/\t/evil.com",
    "/.//evil.com",
  ]) {
    assert.equal(safeNext(bad), "/", String(bad));
  }
});
