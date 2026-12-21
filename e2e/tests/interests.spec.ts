import { type APIRequestContext, expect, test } from "@playwright/test";
import { CSRF, randomUbPoint, seedPlace, signUp } from "./helpers";

// Сонирхол (decision 0017): хэрэглэгч өөрөө сонгох хэсэг + chat/хадгалсан/review-ээс анзаарсан далд санал.

const auth = (token: string) => ({ authorization: `Bearer ${token}`, ...CSRF });
const interests = async (request: APIRequestContext, token: string) =>
  (await (await request.get("/api/me/interests", { headers: auth(token) })).json()) as {
    chosen: string[];
    suggested: string[];
    personalize: boolean;
  };
const ask = (request: APIRequestContext, token: string, content: string) =>
  request
    .post("/api/chat", {
      headers: auth(token),
      data: { messages: [{ role: "user", content }], location: { lat: 47.9186, lng: 106.9177 } },
    })
    .then((r) => r.text());

test("сонирхол API: сонгосон харагдана, chat/хадгалснаас анзаарсан нь санал болно, унтраавал устна", async ({
  request,
}) => {
  const { token } = await signUp(request, "Сонирхол");
  expect(await interests(request, token)).toEqual({ chosen: [], suggested: [], personalize: true });

  const put = await request.put("/api/me/interests", {
    headers: auth(token),
    data: { topics: ["food", "product:skincare", "food"] },
  });
  expect(await put.json()).toEqual({ chosen: ["food", "product:skincare"] });
  expect(
    (await request.put("/api/me/interests", { headers: auth(token), data: { topics: ["DROP TABLE"] } })).status(),
  ).toBe(400);

  // Нэг удаа асуувал хангалтгүй (жин 1), хоёр дахь удаад санал болно. Сонгосон "food" санал болохгүй.
  await ask(request, token, "Ойрхон фитнесс заал");
  await ask(request, token, "Ойрхон хоолны газар");
  await ask(request, token, "Ойрхон хоолны газар");
  expect((await interests(request, token)).suggested).toEqual([]);
  await ask(request, token, "Фитнесс заал хаана байна");
  await expect.poll(async () => (await interests(request, token)).suggested).toEqual(["gym"]);

  // Газар хадгалах (жин 2) шууд санал болно.
  const p = randomUbPoint();
  const id = await seedPlace(request, {
    name: `E2E Сонирхол Баар ${Date.now()}`,
    category: "bar",
    latitude: p.latitude,
    longitude: p.longitude,
  });
  expect((await request.put(`/api/places/${id}/save`, { headers: auth(token) })).status()).toBe(200);
  await expect.poll(async () => (await interests(request, token)).suggested.sort()).toEqual(["bar", "gym"]);

  // Review бичих (жин 3) шууд санал болно.
  const p2 = randomUbPoint();
  const hid = await seedPlace(request, {
    name: `E2E Сонирхол Эмнэлэг ${Date.now()}`,
    category: "health",
    latitude: p2.latitude,
    longitude: p2.longitude,
  });
  const rv = await request.post("/api/reviews", {
    headers: auth(token),
    data: { placeId: hid, rating: 5, body: "Сайн", consent: true },
  });
  expect(rv.status()).toBe(201);
  await expect.poll(async () => (await interests(request, token)).suggested.sort()).toEqual(["bar", "gym", "health"]);

  // Хувийн санал унтраавал анзаарсан дохио устаж, дахин цуглуулахгүй. Сонгосон хэвээр.
  await request.put("/api/me/personalize", { headers: auth(token), data: { on: false } });
  await ask(request, token, "Ойрхон караоке");
  await ask(request, token, "Ойрхон караоке");
  await request.put("/api/me/personalize", { headers: auth(token), data: { on: true } });
  expect(await interests(request, token)).toEqual({
    chosen: ["food", "product:skincare"],
    suggested: [],
    personalize: true,
  });
});

test("сонирхол UI: профайл дээр сонгоход chat-ын эхэнд гарч, товшвол хайна; анзаарсан нь тусдаа", async ({ page }) => {
  const { token } = await signUp(page.request, "СонирхолUI");
  await ask(page.request, token, "Ойрхон эмийн сан");
  await ask(page.request, token, "Эмийн сан хаана байна");

  await page.goto("/me?tab=interests");
  await expect(page.getByTestId("personalize-toggle")).toBeChecked();
  const coffee = page.getByTestId("topic").filter({ hasText: "Кофе" });
  await coffee.click();
  await expect(coffee).toHaveAttribute("aria-pressed", "true");
  await expect.poll(async () => (await interests(page.request, token)).chosen).toEqual(["cafe"]);
  // Dark горимд сонгоогүй товчны бичиг уншигдана (.dark нь zinc-ийг урвуулдаг тул dark:text-zinc-300 бараан болж байсан).
  await page.evaluate(() => document.documentElement.classList.add("dark"));
  const off = page.getByTestId("topic").filter({ hasText: "Хоол" });
  const lum = await off.evaluate((el) => {
    const [r, g, b] = getComputedStyle(el).color.match(/\d+/g)!.map(Number);
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
  });
  expect(lum).toBeGreaterThan(140);
  await page.evaluate(() => document.documentElement.classList.remove("dark"));
  // Анзаарсан санал профайл дээр харагдахгүй.
  await expect(page.getByTestId("interests")).not.toContainText("Танд санал болгох");

  await page.goto("/chat");
  // Сонирхол, санал, жишээ нэг сүлжээнд: сонгосон эхэнд, анзаарсан дараа нь, жишээ давхардахгүй (кофе, эмийн сан хасагдана).
  await expect(page.getByTestId("my-interests")).toContainText("Таны сонирхол");
  await expect(page.getByTestId("interest-chip").getByTestId("card-title")).toHaveText(["Кофе"]);
  await expect(page.getByTestId("suggested-chip").getByTestId("card-title")).toHaveText(["Эмийн сан"]);
  await expect(page.getByTestId("suggestion").getByTestId("card-title")).toHaveText([
    "Ойрхон хоол",
    "Шатахуун",
    "Барааны review",
    "Фитнесс",
  ]);
  // Эхлээгүй chat доош гүйлгэгдэхгүй: мэндчилгээ толгойн ард орохгүй (эзэмшигчийн screenshot 2026-12-21).
  await page.waitForTimeout(800);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  await expect(page.getByRole("heading", { name: /^Сайн байна уу/ })).toBeInViewport();
  await page.getByTestId("interest-chip").click();
  await expect(page.getByTestId("user-msg")).toHaveText(["Ойрхон кофе"]);
});

test('сонирхол олон бол эхний 6 карт харагдаж, "Бүгдийг харах" дарахад бүгд гарна', async ({ page }) => {
  const { token } = await signUp(page.request, "Олон");
  const topics = ["food", "cafe", "fuel", "gym", "bar", "cinema", "leisure", "product:skincare"];
  await page.request.put("/api/me/interests", { headers: auth(token), data: { topics } });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/chat");
  await expect(page.getByTestId("interest-chip")).toHaveCount(8);
  await expect(page.getByTestId("interest-chip").filter({ visible: true })).toHaveCount(6);
  await expect(page.getByTestId("suggestion")).toHaveCount(0);
  await page.getByTestId("show-all-cards").click();
  await expect(page.getByTestId("interest-chip").filter({ visible: true })).toHaveCount(8);
});
