import { expect, type Page, test } from "@playwright/test";
import { CSRF, randomUbPoint, seedPlace, signUp } from "./helpers";

const lastBot = (page: Page) => page.getByTestId("bot-msg").last();
async function send(page: Page, text: string) {
  await page.getByTestId("chat-input").fill(text);
  await page.getByRole("button", { name: "Илгээх" }).click();
}

test("зугаа цэнгэл: боулинг, биллиард, батут, тоглоомын төвийг chat бэлэн дүрмээр олно, нүүр хуудсанд ангилал бий", async ({
  page,
  context,
}) => {
  const point = randomUbPoint();
  const n = Date.now();
  const at = (d: number) => ({ lat: point.latitude + d, lng: point.longitude });
  const seed = (name: string, kind: string | undefined, d: number, category = "leisure") =>
    page.request.post("/api/dev/places", {
      data: { sourceId: `${name}-${n}`, name: `${name} ${n}`, category, ...(kind ? { kind } : {}), ...at(d) },
    });
  await seed("E2E Strike Боулинг", "bowling_alley", 0.004);
  await seed("E2E 789 Pool Billiard", "billiards", 0.003);
  await seed("E2E Jump Батут", "trampoline_park", 0.005);
  await seed("E2E Happy Land тоглоомын төв", "amusement_arcade", 0.006);
  await seed("E2E Teen PC Game", "internet_cafe", 0.001, "game");
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation(point);
  await signUp(page.request, "Зугаа");
  await page.goto("/chat");
  for (const [q, first] of [
    ["Ойрхон боулинг", "E2E Strike Боулинг"],
    ["biliard togloh gazar", "E2E 789 Pool Billiard"],
    ["Батут хаана байна", "E2E Jump Батут"],
    ["Хүүхдийн тоглоомын төв", "E2E Happy Land тоглоомын төв"],
    ["Зугаа цэнгэлийн газрууд", "E2E 789 Pool Billiard"],
  ] as const) {
    await send(page, q);
    await expect(lastBot(page), q).toHaveAttribute("data-source", "rules");
    await expect(lastBot(page).getByTestId("place-card").first(), q).toContainText(first);
    // PC тоглоомын газар зугаа цэнгэлд холилдохгүй
    await expect(lastBot(page).getByTestId("place-card").filter({ hasText: "E2E Teen PC Game" }), q).toHaveCount(0);
  }
  await page.goto("/");
  await page.getByRole("button", { name: "Зугаа цэнгэл" }).click();
  await expect(page.getByTestId("place-card").first()).toContainText("E2E 789 Pool Billiard");
});

test("газар хадгалах: газрын хуудсанд хадгалж, профайлд харагдана, болиход арилна; миний review-ууд (нэргүй ч) профайлд", async ({
  page,
  context,
  request,
}) => {
  const point = randomUbPoint();
  const name = `E2E Хадгалах Кафе ${Date.now()}`;
  const id = await seedPlace(page.request, { name, category: "cafe", ...point });
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation(point);
  const { token } = await signUp(page.request, "Хадгал");
  const auth = { ...CSRF, authorization: `Bearer ${token}` };
  expect(
    (
      await page.request.post("/api/reviews", {
        headers: auth,
        data: { placeId: id, rating: 5, body: "Миний нэргүй review", anonymous: true, consent: true },
      })
    ).status(),
  ).toBe(201);
  // Өөр хэрэглэгчийн review миний жагсаалтад орохгүй
  const o = await signUp(request, "Бусад");
  expect(
    (
      await request.post("/api/reviews", {
        headers: { ...CSRF, authorization: `Bearer ${o.token}` },
        data: { placeId: id, rating: 3, body: "Бусдын review", consent: true },
      })
    ).status(),
  ).toBe(201);

  // Нэвтрээгүй бол хадгалах API татгалзана
  expect((await page.request.put(`/api/places/${id}/save`, { headers: CSRF })).status()).toBe(401);

  await page.goto(`/places/${id}`);
  const save = page.getByTestId("save-place");
  await expect(save).toHaveText(/Хадгалах/);
  await save.click();
  await expect(save).toHaveText(/Хадгалсан/);
  await page.reload();
  await expect(page.getByTestId("save-place")).toHaveAttribute("aria-pressed", "true");

  await page.goto("/me");
  await expect(page.getByTestId("my-reviews")).toContainText("Миний нэргүй review");
  await expect(page.getByTestId("my-reviews").getByTestId("review")).toHaveCount(1);
  await page.getByRole("tab", { name: /Хадгалсан/ }).click();
  await expect(page.getByTestId("saved-places").getByTestId("place-card")).toHaveCount(1);
  await page.getByTestId("saved-places").getByTestId("place-card").getByRole("link").first().click();
  await expect(page.getByRole("heading", { name })).toBeVisible();
  await page.getByTestId("save-place").click();
  await expect(page.getByTestId("save-place")).toHaveText(/Хадгалах/);
  await page.getByTestId("back-link").click();
  await expect(page).toHaveURL(/\/me\?tab=saved$/);
  await expect(page.getByRole("tab", { name: /Хадгалсан/ })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByTestId("saved-places").getByTestId("place-card")).toHaveCount(0);
});
