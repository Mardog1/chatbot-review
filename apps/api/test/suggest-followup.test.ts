import assert from "node:assert/strict";
import { test } from "node:test";
import { mn } from "../../web/lib/i18n/mn.js";
import { chipText, followUpChips } from "../../web/lib/suggest.js";

// Хариултын дараах санал яриан дээр тулгуурлана (эзэмшигч 2026-12-23: асуусан асуулт нь эхний санал хэвээр байсан).
const noon = new Date(2026, 11, 23, 12, 0);
const texts = (asked: string[], shown: Parameters<typeof followUpChips>[1] = "food", tick = 0) =>
  followUpChips(asked, shown, tick, mn, noon).map(chipText);

test("followUpChips: сая асуусан асуултыг дахин санал болгохгүй, ижил ангиллын өөр хувилбар гаргана", () => {
  const out = texts(["Үнэлгээ сайтай хоолны газар"]);
  assert.ok(!out.includes("Үнэлгээ сайтай хоолны газар"), out.join(" | "));
  const { pool } = mn.suggest;
  assert.ok(
    [pool.pizza, pool.buuz, pool.lunch].some((x) => out.includes(x)),
    out.join(" | "),
  );
  // Хоолны дараа кофе шоп (холбоотой ангилал).
  assert.ok(
    out.some((c) => c.includes("кофе")),
    out.join(" | "),
  );
  assert.equal(out.at(-1), mn.suggest.pool.wrongLocation);
  // Хоолтой холбоогүй барааны асуулт гарахгүй.
  assert.ok(!out.includes(mn.suggest.pool.drySkin), out.join(" | "));
  assert.equal(new Set(out).size, out.length);
});

test("followUpChips: ярианы өмнөх асуултуудыг ч дахин гаргахгүй", () => {
  const asked = ["Ойрхон пицца", "Ойрхон бууз, хуушуур", "Хамгийн ойрхон хоолны газар"];
  const out = texts(asked);
  for (const a of asked) assert.ok(!out.includes(a), `${a} давтагдсан: ${out.join(" | ")}`);
  assert.ok(out.length >= 3, out.join(" | "));
});

test("followUpChips: шатахууны дараа авто үйлчилгээ, барааны дараа барааны санал", () => {
  const fuel = texts(["Ойрхон шатахуун"], "fuel");
  assert.ok(!fuel.includes("Ойрхон шатахуун"));
  assert.ok(
    fuel.some((c) => c === mn.suggest.pool.carWash || c === mn.suggest.pool.carRepair),
    fuel.join(" | "),
  );
  const product = texts(["Хуурай арьсанд ямар тос тохирох вэ?"], "product");
  assert.ok(!product.includes("Хуурай арьсанд ямар тос тохирох вэ?"));
  assert.ok(product.includes(mn.suggest.pool.reviewProduct));
});

test('followUpChips: ижил ангиллаар ойрхныг асуусан бол "Хамгийн ойрхон" дахин гаргахгүй', () => {
  const out = texts(["Үнэлгээ сайтай хоолны газар", "Үдийн хоол хаана идэх вэ?"]);
  assert.ok(!out.includes("Хамгийн ойрхон хоолны газар"), out.join(" | "));
  assert.ok(out.length >= 3, out.join(" | "));
});
