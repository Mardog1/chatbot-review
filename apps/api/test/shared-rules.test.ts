import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { CATEGORIES as WEB_CATEGORIES } from "../../web/lib/categories.js";
import * as webEmergency from "../../web/lib/emergency.js";
import { LANGS as WEB_LANGS } from "../../web/lib/i18n/langs.js";
import { skeleton as webSkeleton } from "../../web/lib/skeleton.js";
import { LANGS } from "../src/i18n/lang.js";
import * as apiEmergency from "../src/lexicon/emergency.js";
import { CATEGORIES } from "../src/lexicon/intents.js";
import { skeleton } from "../src/lexicon/normalize.js";

// Web нь api-аас import хийдэггүй тул эдгээр дүрэм хоёр газар бичигдсэн. Зөрвөл энэ тест унана.

test("яаралтай тусламжийн дүрэм, утасны дугаар api ба web-д ижил", () => {
  assert.deepEqual(webEmergency.EMERGENCY_RULES, apiEmergency.EMERGENCY_RULES);
  assert.equal(webEmergency.EMERGENCY_NUMBER, apiEmergency.EMERGENCY_NUMBER);
  assert.equal(webEmergency.FIRE_NUMBER, apiEmergency.FIRE_NUMBER);
  assert.equal(webEmergency.CRISIS_NUMBER, apiEmergency.CRISIS_NUMBER);
  for (const text of ["bi tsus aldaad baina", "цусны шинжилгээ", "гал гарлаа", "Гал гарсан", "103", "103-р сургууль"]) {
    assert.equal(webEmergency.emergencyKind(text), apiEmergency.emergencyKind(text), text);
  }
});

test("skeleton (кирилл/латин нэг хэлбэр) api ба web-д ижил", () => {
  const alphabet = "абвгдеёжзийклмноөпрстуүфхцчшщъыьэюя";
  for (const text of [alphabet, alphabet.toUpperCase(), "Khaan Bank, x w", "Хаан  банк!!!", "aaaa хоооол 24/7"]) {
    assert.equal(webSkeleton(text), skeleton(text), text);
  }
});

test("газрын ангилал api ба web-д ижил", () => {
  assert.deepEqual(WEB_CATEGORIES.map((c) => c.id).sort(), [...CATEGORIES].sort());
});

test("дэмждэг хэл ба гадаад хэлний яаралтай тусламжийн дүрэм api ба web-д ижил", () => {
  assert.deepEqual(WEB_LANGS, LANGS);
  const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");
  assert.equal(read("../../web/lib/emergency-foreign.ts"), read("../src/lexicon/emergency-foreign.ts"));
});
