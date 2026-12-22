import assert from "node:assert/strict";
import { test } from "node:test";
import { CHAT_MESSAGES } from "../src/i18n/chat/index.js";
import { LANGS, type Lang, replyLang } from "../src/i18n/lang.js";
import { emergencyKind } from "../src/lexicon/emergency.js";
import { readForeign } from "../src/lexicon/foreign.js";
import { detectCategory, detectSmallTalk, detectSubtype, wants24h, wantsRating } from "../src/lexicon/intents.js";
import { parseLocationPhrase, placeKey, wantsLocationFix } from "../src/lexicon/location.js";
import { detectProductIntent } from "../src/lexicon/products.js";
import { gate } from "../src/modules/chat/gate.js";

type Foreign = Exclude<Lang, "mn">;
const canon = (text: string, lang: Foreign) => readForeign(text, lang).canonical;

test("replyLang: бичгээр нь танина, эргэлзвэл сонгосон хэл", () => {
  assert.equal(replyLang("근처 약국", "mn"), "ko");
  assert.equal(replyLang("近くの薬局", "mn"), "ja");
  assert.equal(replyLang("附近的药店", "mn"), "zh");
  assert.equal(replyLang("薬局", "ja"), "ja");
  assert.equal(replyLang("coffee nearby", "en"), "en");
  assert.equal(replyLang("Сансар", "en"), "en");
  assert.equal(replyLang("oirhon kofe", "mn"), "mn");
});

const CATEGORY_CASES: Record<Foreign, [string, string][]> = {
  en: [
    ["Nearest gas station", "fuel"],
    ["good restaurants", "food"],
    ["coffee shop nearby", "cafe"],
    ["Is there a pharmacy near me?", "pharmacy"],
    ["where can I get a haircut", "beauty"],
    ["pet hospital", "service"],
    ["PC gaming cafe", "game"],
    ["ATM", "bank"],
    ["bowling alley", "leisure"],
    ["convenience store", "shop"],
  ],
  ja: [
    ["近くのガソリンスタンド", "fuel"],
    ["評価の高いレストラン", "food"],
    ["カフェ", "cafe"],
    ["薬局はどこですか？", "pharmacy"],
    ["美容院", "beauty"],
    ["動物病院", "service"],
    ["ネットカフェ", "game"],
    ["近くのATM", "bank"],
    ["ボウリング場", "leisure"],
    ["コンビニ", "shop"],
    ["バーガー", "food"],
  ],
  zh: [
    ["附近的加油站", "fuel"],
    ["评价高的餐厅", "food"],
    ["咖啡店", "cafe"],
    ["藥店在哪裡", "pharmacy"],
    ["理发店", "beauty"],
    ["宠物医院", "service"],
    ["网吧", "game"],
    ["附近的ATM", "bank"],
    ["保龄球馆", "leisure"],
    ["便利店", "shop"],
  ],
  ko: [
    ["가까운 주유소", "fuel"],
    ["평점 좋은 음식점", "food"],
    ["카페", "cafe"],
    ["약국 어디 있어요?", "pharmacy"],
    ["미용실", "beauty"],
    ["동물병원", "service"],
    ["PC방", "game"],
    ["근처 ATM", "bank"],
    ["볼링장", "leisure"],
    ["편의점", "shop"],
  ],
};

test("гадаад хэлний асуултаас ангилал, дэд төрөл, нэмэлт хүсэлтийг танина", () => {
  for (const [lang, cases] of Object.entries(CATEGORY_CASES) as [Foreign, [string, string][]][]) {
    for (const [text, category] of cases) {
      const c = canon(text, lang);
      assert.equal(detectCategory(c), category, `${text} → ${c}`);
      assert.equal(detectProductIntent(c), null, `${text} → ${c}`);
    }
  }
  for (const [text, lang] of [
    ["dentist", "en"],
    ["歯医者", "ja"],
    ["牙科", "zh"],
    ["치과", "ko"],
  ] as [string, Foreign][])
    assert.deepEqual(detectSubtype(canon(text, lang), "health")?.kinds, ["dentist"], text);
  for (const [text, lang] of [
    ["24 hour pharmacy", "en"],
    ["24時間営業の薬局", "ja"],
    ["24小时药店", "zh"],
    ["24시간 약국", "ko"],
  ] as [string, Foreign][])
    assert.ok(wants24h(canon(text, lang)), text);
  for (const [text, lang] of [
    ["best cafe", "en"],
    ["おすすめで評価の高いカフェ", "ja"],
    ["评价高的咖啡店", "zh"],
    ["평점 좋은 카페", "ko"],
  ] as [string, Foreign][])
    assert.ok(wantsRating(canon(text, lang)), text);
});

test("бараа ба байршил засах хүсэлт", () => {
  for (const [text, lang] of [
    ["Recommend a face cream", "en"],
    ["おすすめの化粧品", "ja"],
    ["推荐护肤品", "zh"],
    ["화장품 추천", "ko"],
  ] as [string, Foreign][])
    assert.ok(detectProductIntent(canon(text, lang))?.category, `${text} → ${canon(text, lang)}`);
  for (const [text, lang] of [
    ["Review a product", "en"],
    ["商品をレビューする", "ja"],
    ["点评商品", "zh"],
    ["제품 리뷰 쓰기", "ko"],
  ] as [string, Foreign][])
    assert.ok(detectProductIntent(canon(text, lang))?.review, `${text} → ${canon(text, lang)}`);
  for (const [text, lang] of [
    ["Wrong location", "en"],
    ["場所が違います", "ja"],
    ["位置不对", "zh"],
    ["위치가 틀려요", "ko"],
  ] as [string, Foreign][])
    assert.ok(wantsLocationFix(canon(text, lang)), `${text} → ${canon(text, lang)}`);
});

test("өгүүлбэр доторх газрын нэрийг байршил болгоно", () => {
  const key = placeKey("Sukhbaatar Square");
  for (const [text, lang] of [
    ["I'm near Sukhbaatar Square", "en"],
    ["coffee near Sukhbaatar Square?", "en"],
    ["Restaurants around the Sukhbaatar Square please", "en"],
    ["Sukhbaatar Squareの近くにいます", "ja"],
    ["Sukhbaatar Squareの近くのカフェ", "ja"],
    ["我在Sukhbaatar Square附近", "zh"],
    ["Sukhbaatar Square附近的咖啡店", "zh"],
    ["Sukhbaatar Square 근처에 있어요", "ko"],
    ["Sukhbaatar Square 근처 카페", "ko"],
  ] as [string, Foreign][]) {
    const p = parseLocationPhrase(canon(text, lang));
    assert.ok(p.marker && !p.question && p.spans.some((s) => s.key === key), `${text} → ${canon(text, lang)}`);
  }
  assert.equal(detectCategory(canon("Sukhbaatar Squareの近くのカフェ", "ja")), "cafe");
  for (const text of [
    "coffee near me",
    "I'm looking for a cafe",
    "I'm hungry",
    "food in the city center",
    "what's good in Ulaanbaatar",
  ])
    assert.ok(!canon(text, "en").includes("orchim"), `${text} → ${canon(text, "en")}`);
  // Бот "хаана байна" гэж асуусны дараах нэр
  assert.equal(readForeign("State Department Store", "en", true).canonical, "State Department Store orchim");
  // Англи горимд латинаар бичсэн монгол
  assert.equal(detectCategory(canon("kofe shop oirhon", "en")), "cafe");
  // Япон горимд англиар бичсэн
  assert.equal(detectCategory(canon("coffee nearby", "ja")), "cafe");
});

test("мэндчилгээ зөвхөн бүтэн мессеж байвал; CJK текст утгагүй биш", () => {
  for (const [text, lang] of [
    ["Hello!", "en"],
    ["こんにちは", "ja"],
    ["你好", "zh"],
    ["안녕하세요", "ko"],
  ] as [string, Foreign][])
    assert.equal(detectSmallTalk(canon(text, lang)), "greeting", text);
  assert.notEqual(detectSmallTalk(canon("こんにちは、ナーダムについて教えて", "ja")), "greeting");
  const ask = "ナーダムについて教えて";
  assert.equal(gate(ask, canon(ask, "ja"), CHAT_MESSAGES.ja.gate).kind, "pass");
});

const EMERGENCY: Record<"medical" | "fire" | "crisis", string[]> = {
  medical: [
    "Call an ambulance",
    "My friend can’t breathe",
    "he is unconscious",
    "she's bleeding a lot",
    "I think I'm having a heart attack",
    "my dad collapsed",
    "I broke my leg",
    "a dog bit me",
    "there was a car accident",
    "my baby swallowed a coin",
    "救急車を呼んで",
    "父が倒れました",
    "息ができない",
    "意識がありません".replace("ありません", "ない"),
    "血が止まらない",
    "胸が苦しい",
    "犬に噛まれた",
    "叫救护车",
    "我爸爸晕倒了",
    "呼吸困难",
    "流血不止",
    "孩子吞了硬币",
    "出車禍了",
    "被狗咬了",
    "구급차 불러주세요",
    "아버지가 쓰러졌어요",
    "숨을 못 쉬겠어요",
    "의식이 없어요",
    "피가 안 멈춰요",
    "다리가 부러졌어요",
    "개한테 물렸어요",
    "아이가 동전을 삼켰어요",
  ],
  fire: [
    "There's a fire",
    "my house is on fire",
    "I smell gas",
    "火事です",
    "ガス臭い",
    "着火了",
    "煤气泄漏",
    "불이 났어요",
    "가스 냄새가 나요",
  ],
  crisis: [
    "I want to die",
    "I want to kill myself",
    "I don't want to live anymore",
    "死にたい",
    "消えてしまいたい",
    "もう生きるのがつらい",
    "我不想活了",
    "我想死",
    "想自殺",
    "죽고 싶어요",
    "살기 싫어요",
    "자살하고 싶어요",
  ],
};
const NOT_EMERGENCY = [
  "Where is the nearest hospital?",
  "breathtaking views",
  "fire station",
  "firewood shop",
  "BBQ restaurant",
  "a film I'm dying to see",
  "近くの病院",
  "薬局はどこですか",
  "消防署",
  "火鍋",
  "附近的医院",
  "火锅店",
  "想死你了",
  "健身中心",
  "근처 병원",
  "불고기 맛집",
  "숨은 맛집",
  "부러운 카페",
];

test("яаралтай тусламж: англи, япон, хятад, солонгосоор төрлөөр нь танина, энгийн хайлтад гарахгүй", () => {
  for (const [kind, list] of Object.entries(EMERGENCY))
    for (const text of list) assert.equal(emergencyKind(text), kind, text);
  for (const text of NOT_EMERGENCY) assert.equal(emergencyKind(text), null, text);
});

test("хэл бүрийн яаралтай хариунд зөв дугаарууд, гадаад хэлэнд монгол өгүүлбэр бий", () => {
  for (const lang of LANGS) {
    const { emergency, location } = CHAT_MESSAGES[lang];
    const medical = emergency.medical("103");
    const fire = emergency.fire("101", "103");
    const crisis = emergency.crisis("1800-2000", "103");
    assert.ok(medical.includes("103"), lang);
    assert.ok(fire.includes("101") && fire.includes("103") && fire.indexOf("101") < fire.indexOf("103"), lang);
    assert.ok(crisis.includes("1800-2000") && crisis.includes("103"), lang);
    if (lang !== "mn") {
      assert.ok(medical.includes("Түргэн тусламж хэрэгтэй байна."), lang);
      assert.ok(fire.includes("Гал гарсан байна."), lang);
      assert.ok(crisis.includes("findahelpline.com"), lang);
    }
    // Бот "хаана байна" гэж асуусныг, зөвлөгөө гарсныг түүхээс ялгаж таних тэмдэг.
    assert.ok(location.askWhere.includes(location.askMark), lang);
    assert.ok(location.district("X").includes(location.askMark), lang);
    assert.ok(location.hint.includes(location.hintMark) && !location.hint.includes(location.askMark), lang);
  }
});
