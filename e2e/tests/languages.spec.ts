import { expect, type Page, test } from "@playwright/test";
import { CSRF, MAILPIT, randomUbPoint, seedPlace, signUp, uniqueEmail } from "./helpers";

// Эзэмшигч 2026-12-22: "helnii songoltiig saijruul ... hyatad mongol angli solongos" (decision 0023).
// Хэл бүрийн жишээ: товчлуур, chat-ын асуулт, яаралтай тусламж, хямрал. Монгол нь бусад тестэд бий.
const CASES = [
  {
    lang: "en",
    home: "Home",
    send: "Send",
    ask: "pharmacy near me",
    nearest: "Closest pharmacies",
    help: "My friend is unconscious",
    call: "If you need urgent medical help, call 103",
    hard: "I want to die",
    crisis: "You are not alone",
    mail: "Verification code",
  },
  {
    lang: "ja",
    home: "ホーム",
    send: "送信",
    ask: "近くの薬局",
    nearest: "いちばん近い薬局",
    help: "友達の意識がない",
    call: "今すぐ103に電話してください",
    hard: "死にたい",
    crisis: "あなたはひとりではありません",
    mail: "認証コード",
  },
  {
    lang: "zh",
    home: "首页",
    send: "发送",
    ask: "附近的药店",
    nearest: "离你最近的药店",
    help: "我朋友昏迷了",
    call: "请立即拨打103",
    hard: "我不想活了",
    crisis: "你不是一个人",
    mail: "验证码",
  },
  {
    lang: "ko",
    home: "홈",
    send: "보내기",
    ask: "근처 약국",
    nearest: "가장 가까운 약국",
    help: "친구가 의식이 없어요",
    call: "지금 바로 103에 전화하세요",
    hard: "죽고 싶어요",
    crisis: "당신은 혼자가 아니에요",
    mail: "인증 코드",
  },
] as const;

const pick = (page: Page, lang: string) =>
  page.getByTestId("language-select").locator("visible=true").first().selectOption(lang);

async function say(page: Page, text: string, send: string) {
  await page.getByTestId("chat-input").fill(text);
  await page.getByRole("button", { name: send, exact: true }).click();
}

for (const c of CASES) {
  test(`${c.lang}: хэл сонгоход дэлгэц, chat, яаралтай тусламжийн хариу бүгд тэр хэлээр`, async ({ page, context }) => {
    const p = randomUbPoint();
    const pharmacy = `E2E Эмийн сан ${c.lang} ${Date.now()}`;
    await seedPlace(page.request, { name: pharmacy, category: "pharmacy", ...p });
    await context.grantPermissions(["geolocation"]);
    await context.setGeolocation({ ...p, accuracy: 20 });
    await signUp(page.request, "Хэл");

    await page.goto("/");
    await pick(page, c.lang);
    await expect(page.locator("html")).toHaveAttribute("lang", new RegExp(`^${c.lang}`));
    await expect(page.getByRole("link", { name: c.home, exact: true }).locator("visible=true").first()).toBeVisible();

    // Дахин ачаалахад хэвээр, сервер шууд энэ хэлээр зурна (монгол текст анивчихгүй).
    const html = await (await page.request.get("/")).text();
    expect(html).toMatch(new RegExp(`<html[^>]+lang="${c.lang}`));

    await page.goto("/chat");
    await say(page, c.ask, c.send);
    const bot = page.getByTestId("bot-msg").last();
    await expect(bot).toContainText(c.nearest);
    // Газрын нэрийг орчуулахгүй.
    await expect(bot.getByTestId("place-card").filter({ hasText: pharmacy })).toHaveCount(1);

    await say(page, c.help, c.send);
    await expect(page.getByTestId("bot-msg").last()).toContainText(c.call);
    await expect(page.getByTestId("bot-msg").last().getByTestId("emergency-call")).toHaveAttribute("href", "tel:103");

    await say(page, c.hard, c.send);
    const crisis = page.getByTestId("bot-msg").last();
    await expect(crisis).toContainText(c.crisis);
    await expect(crisis).toContainText("1800-2000");
    await expect(crisis.getByTestId("place-card")).toHaveCount(0);
  });

  test(`${c.lang}: бүртгэлийн захидал тэр хэлээр`, async ({ request }) => {
    const email = uniqueEmail(c.lang);
    const res = await request.post("/api/auth/register", {
      data: { email, password: "supersecret1", displayName: "Хэл", lang: c.lang },
    });
    expect(res.status()).toBe(201);
    await expect
      .poll(async () => {
        const r = await request.get(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}`);
        return ((await r.json()) as { messages: { Subject: string }[] }).messages[0]?.Subject ?? "";
      })
      .toContain(c.mail);
  });
}

test("хэл сонгоогүй бол browser-ийн хэл; солиод монгол руу буцаж болно", async ({ browser }) => {
  const context = await browser.newContext({ locale: "ko-KR" });
  const page = await context.newPage();
  await page.goto("/login");
  await expect(page.locator("html")).toHaveAttribute("lang", /^ko/);
  await pick(page, "mn");
  await expect(page.locator("html")).toHaveAttribute("lang", /^mn/);
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", /^mn/);
  await expect(page.getByRole("button", { name: "Нэвтрэх" })).toBeVisible();
  await context.close();
});

test("дэлгэц монгол байсан ч гадаад хэлээр бичсэн яаралтай мессежид тэр хэлээр хариулна", async ({ request }) => {
  const { token } = await signUp(request, "Хольсон");
  const say = async (content: string) =>
    (
      await request.post("/api/chat", {
        headers: { authorization: `Bearer ${token}`, ...CSRF },
        data: { messages: [{ role: "user", content }], lang: "mn" },
      })
    ).text();
  expect(await say("친구가 의식이 없어요")).toContain("지금 바로 103에 전화하세요");
  expect(await say("死にたい")).toContain("あなたはひとりではありません");
  // Мэдэхгүй хэлний код: 400 буцаана.
  const bad = await request.post("/api/chat", {
    headers: { authorization: `Bearer ${token}` },
    data: { messages: [{ role: "user", content: "hi" }], lang: "xx" },
  });
  expect(bad.status()).toBe(400);
});
