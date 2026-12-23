import assert from "node:assert/strict";
import { test } from "node:test";
import { DICTIONARIES } from "../../web/lib/i18n/dictionaries.js";
import { initialLang } from "../../web/lib/i18n/langs.js";
import type { Messages } from "../../web/lib/i18n/mn.js";
import { chipCall, completeChips, followUpChips, urgentChips } from "../../web/lib/suggest.js";
import { asksWhere, CHAT_MESSAGES } from "../src/i18n/chat/index.js";
import { LANGS, type Lang } from "../src/i18n/lang.js";
import { emergencyKind } from "../src/lexicon/emergency.js";
import { readForeign } from "../src/lexicon/foreign.js";
import { detectCategory, detectSubtype, wants24h, wantsRating } from "../src/lexicon/intents.js";
import { parseLocationPhrase, wantsLocationFix } from "../src/lexicon/location.js";
import { detectProductIntent } from "../src/lexicon/products.js";

// Web дээрх товч, картын текст chat-д тэр чигээрээ илгээгддэг. Орчуулга өөрчлөгдөхөд chat таньдаг хэвээр эсэхийг шалгана.

const FOREIGN = LANGS.filter((l) => l !== "mn");
const canon = (text: string, lang: Lang) => (lang === "mn" ? text : readForeign(text, lang).canonical);

/** Chat юу гэж ойлгох вэ: "product", газрын ангилал эсвэл null. */
const topicOf = (text: string, lang: Lang) => {
  const c = canon(text, lang);
  return detectProductIntent(c) ? "product" : detectCategory(c);
};

test("сэдвийн асуултууд бүх хэлэнд зөв ангилалд очно", () => {
  for (const lang of LANGS) {
    const t = DICTIONARIES[lang];
    for (const [id, q] of Object.entries(t.topicPlaceQ)) assert.equal(topicOf(q, lang), id, `${lang}: ${q}`);
    for (const [id, q] of Object.entries(t.topicProductQ))
      assert.equal(detectProductIntent(canon(q, lang))?.category, id, `${lang}: ${q}`);
    const { starters } = t;
    for (const id of ["food", "cafe", "fuel", "pharmacy", "gym"] as const)
      assert.equal(topicOf(starters[id].q, lang), id, `${lang}: ${starters[id].q}`);
    assert.equal(detectProductIntent(canon(starters.cosmetics.q, lang))?.category, "cosmetics", lang);
    assert.ok(wantsRating(canon(starters.food.q, lang)), lang);
    assert.ok(wants24h(canon(starters.pharmacy.q, lang)), lang);
  }
});

test("chat-ын саналууд гадаад хэлэнд монгол эхтэйгээ ижил утгатай уншигдана", () => {
  type Key = keyof Messages["suggest"]["pool"];
  const mn = DICTIONARIES.mn.suggest.pool;
  // Монгол текстийг нь дүрэм биш Claude хариулдаг, гадаадад нь тодорхой ангилалтай.
  const OWN: Partial<Record<Key, string>> = { pizza: "food", open24: "shop" };
  for (const key of Object.keys(mn) as Key[]) {
    const source = mn[key];
    const product = detectProductIntent(source);
    const category = product ? null : detectCategory(source);
    for (const lang of FOREIGN) {
      const text = DICTIONARIES[lang].suggest.pool[key];
      const c = canon(text, lang);
      const note = `${lang} ${key}: ${text} → ${c}`;
      if (key.startsWith("at") && key !== "atm") {
        const p = parseLocationPhrase(c);
        assert.ok(p.marker && !p.question, note);
        continue;
      }
      assert.equal(topicOf(text, lang), product ? "product" : (OWN[key] ?? category), note);
      assert.equal(wants24h(c), wants24h(source), note);
      assert.equal(wantsLocationFix(c), wantsLocationFix(source), note);
      if (product) {
        const got = detectProductIntent(c)!;
        assert.deepEqual(
          [got.category, got.review, got.howto],
          [product.category, product.review, product.howto],
          note,
        );
      } else {
        assert.equal(wantsRating(c), wantsRating(source), note);
        // Дэд төрөлтэй (боулинг, шүдний эмнэлэг ...) санал хэлээр ерөнхий болж болохгүй.
        const sub = category && detectSubtype(source, category);
        if (sub) assert.deepEqual(detectSubtype(c, category)?.kinds, sub.kinds, note);
      }
    }
  }
});

test("хариултын дараах санал бүх хэлэнд ижил ангилалд очно", () => {
  for (const lang of FOREIGN) {
    const { best, nearest, label } = DICTIONARIES[lang].suggest;
    for (const [id, name] of Object.entries(label))
      for (const text of [best(name), nearest(name)]) assert.equal(topicOf(text, lang), id, `${lang}: ${text}`);
  }
});

test("яаралтай үеийн товч бүх хэлэнд зөв дугаар руу залгана", () => {
  for (const lang of LANGS) {
    const t = DICTIONARIES[lang];
    assert.equal(emergencyKind(t.suggest.hospital), "medical", lang);
    assert.deepEqual(urgentChips("suicide", t).map(chipCall), ["18002000", "103"], lang);
    assert.deepEqual(urgentChips("there is a fire", t).map(chipCall), ["101", "103"], lang);
    assert.deepEqual(urgentChips("he is unconscious", t).map(chipCall), ["103", null, null], lang);
    assert.deepEqual(followUpChips(["I need an ambulance"], "food", 0, t), urgentChips("ambulance", t), lang);
  }
});

test("бичиж байхад гарах санал: сонгосон хэлээр, зөвхөн таарсан нь", () => {
  const first = (input: string, lang: Lang) => completeChips(input, DICTIONARIES[lang], 12)[0];
  assert.equal(first("bowl", "en"), "🎳 Bowling nearby");
  assert.equal(first("where can i get coffee", "en"), "☕ Coffee shop nearby");
  assert.equal(first("薬局", "ja"), "💊 24時間営業の薬局");
  assert.equal(first("ボウリング", "ja"), "🎳 近くのボウリング場");
  assert.equal(first("保龄球", "zh"), "🎳 附近的保龄球馆");
  assert.equal(first("주유소", "ko"), "⛽ 가까운 주유소");
  assert.equal(first("bowling", "ko"), "🎳 가까운 볼링장");
  for (const [text, lang] of [
    ["where is", "en"],
    ["near me", "en"],
    ["近くの", "ja"],
    ["附近的", "zh"],
    ["가까운", "ko"],
  ] as [string, Lang][])
    assert.deepEqual(completeChips(text, DICTIONARIES[lang], 12), [], text);
});

test("web-ийн байршлын асуултыг chat асуулт гэж таньж, зааварт бичсэн товчны нэр web-ийнхтэй ижил", () => {
  for (const lang of LANGS) {
    const t = DICTIONARIES[lang];
    for (const text of [t.locationPrompt.off, t.locationPrompt.noReply]) assert.ok(asksWhere(text), `${lang}: ${text}`);
    if (lang !== "mn") assert.ok(asksWhere(t.locationPrompt.outside), lang);
    const { products, places } = CHAT_MESSAGES[lang];
    if (lang === "mn") continue;
    for (const name of [t.chat.reviewProduct, t.review.publish, t.review.anonymousUser])
      assert.ok(products.howto.includes(name), `${lang}: ${name}`);
    assert.ok(places.open24Source.includes(t.place.usually24.replace("🌙 ", "")), lang);
  }
});

test("анхны хэл: cookie, дараа нь япон/хятад/солонгос browser, бусад үед монгол", () => {
  assert.equal(initialLang("en", "ja"), "en");
  assert.equal(initialLang("xx", "ko-KR,ko;q=0.9,en;q=0.8"), "ko");
  assert.equal(initialLang(undefined, "zh-TW,zh;q=0.9"), "zh");
  assert.equal(initialLang(undefined, "en-US,ja;q=0.5"), "mn");
  assert.equal(initialLang(undefined, null), "mn");
});
