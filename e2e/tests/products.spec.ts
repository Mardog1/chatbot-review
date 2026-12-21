import { expect, type Page, test } from "@playwright/test";
import { CSRF, signUp } from "./helpers";

const lastBot = (page: Page) => page.getByTestId("bot-msg").last();
async function send(page: Page, text: string) {
  await page.getByTestId("chat-input").fill(text);
  await page.getByRole("button", { name: "Илгээх" }).click();
}

test("бараа API: нэрээр давхардуулахгүй (кирилл/латин, том/жижиг), хараалыг татгалзана, review үлдээнэ", async ({
  request,
}) => {
  const { token } = await signUp(request, "Бараа");
  const auth = { authorization: `Bearer ${token}`, ...CSRF };
  const n = Date.now();
  const a = await request.post("/api/products", {
    headers: auth,
    data: { name: `Тестхуухос ${n}`, brand: "E2E", category: "skincare" },
  });
  expect(a.status()).toBe(201);
  const b = await request.post("/api/products", {
    headers: auth,
    data: { name: `testhuuhos ${n}`, category: "other" },
  });
  expect(b.status()).toBe(200);
  expect((await b.json()).id).toBe((await a.json()).id);
  expect((await request.post("/api/products", { headers: auth, data: { name: "novsh tos" } })).status()).toBe(400);
  const id = (await a.json()).id as string;
  // placeId, productId хоёуланг нь эсвэл аль нь ч өгөхгүй бол 400
  expect((await request.post("/api/reviews", { headers: auth, data: { rating: 5, consent: true } })).status()).toBe(
    400,
  );
  expect(
    (
      await request.post("/api/reviews", {
        headers: auth,
        data: { productId: id, rating: 4, body: "Сайн", consent: true },
      })
    ).status(),
  ).toBe(201);
  const page = await request.get(`/api/products/${id}`);
  const data = await page.json();
  expect(data.product.rating).toEqual({ avg: 4, count: 1 });
  expect(data.reviews[0].targetType).toBe("product");
  const feed = await (await request.get("/api/community/feed")).json();
  expect(feed.items.find((r: { product?: { id: string } }) => r.product?.id === id)).toBeTruthy();
});

test("chat: байршил асуусны дараа ч барааны асуулт байршил гэж андуурагдахгүй", async ({ page }) => {
  await signUp(page.request, "Андуурал");
  await page.goto("/chat");
  await expect(lastBot(page)).toContainText("Таны байршил унтраалттай байна", { timeout: 20_000 });
  await send(page, "goo saihnii baraanii suggest ug");
  await expect(lastBot(page)).not.toContainText("олсонгүй");
  await expect(lastBot(page)).toHaveAttribute("data-source", "rules");
  await expect(lastBot(page)).toContainText("гоо сайхны бараа");
  await expect(lastBot(page).getByRole("button", { name: "⭐ Бараанд review үлдээх" })).toBeVisible();
  await expect(page.getByTestId("place-card")).toHaveCount(0);
});

test("chat: бараанд review үлдээх заавар → review → дараа нь хэрэглэгчдийн үнэлгээгээр санал болгож, Community-д харагдана", async ({
  page,
}) => {
  await signUp(page.request, "Тос");
  await page.goto("/chat");
  await send(page, "Барааны review яаж хийх вэ?");
  await expect(lastBot(page)).toContainText("Бараанд review үлдээх нь амархан");
  await lastBot(page).getByRole("button", { name: "⭐ Бараанд review үлдээх" }).click();

  const name = `E2E Чийгшүүлэх тос ${Date.now()}`;
  const dialog = page.getByRole("dialog", { name: "Review үлдээх" });
  await dialog.getByLabel("Барааны нэр").fill(name);
  await dialog.getByLabel("Брэнд (заавал биш)").fill("E2EBrand");
  await dialog.getByRole("radio", { name: "🧴 Арьс арчилгаа" }).click();
  await dialog.getByRole("radio", { name: "5 од" }).click();
  await dialog.getByLabel("Сэтгэгдэл (заавал биш)").fill("Хуурай арьсанд маш сайн");
  await dialog.getByLabel("Ойлголоо, зөвшөөрч байна").check();
  await dialog.getByRole("button", { name: "Нийтлэх" }).click();
  await expect(page.getByRole("status")).toContainText("Review нийтлэгдлээ");

  await send(page, "Үнэлгээ сайтай нүүрний тос санал болго");
  const card = lastBot(page).getByTestId("product-card").filter({ hasText: name });
  await expect(lastBot(page)).toContainText("Манай хэрэглэгчдийн үнэлгээгээр");
  await expect(card).toHaveCount(1);
  await expect(card).toContainText("Хуурай арьсанд маш сайн");

  await card.getByRole("link").click();
  await expect(page).toHaveURL(/\/products\/[^?]+\?from=chat$/);
  await expect(page.getByRole("heading", { name })).toBeVisible();
  await page.getByTestId("back-link").click();
  await expect(page).toHaveURL(/\/chat$/);

  await page.goto("/");
  await expect(page.getByTestId("review-product").filter({ hasText: name }).first()).toBeVisible();
});

test("chat: барааны санал хоосон үед review зохиохгүй, үлдээхийг санал болгоно", async ({ page }) => {
  await signUp(page.request, "Хоосон");
  await page.goto("/chat");
  await send(page, "Ямар үнэртэн сайн бэ? санал болго");
  await expect(lastBot(page)).toContainText(/review үлдээгээгүй|үнэлгээгээр/);
  await expect(lastBot(page).getByRole("button", { name: "⭐ Бараанд review үлдээх" })).toBeVisible();
});

test('search_products хэрэгсэл: "нүүрний тос" гэх мэт төрлийн үгээр хайхад ангиллаар олно', async ({ request }) => {
  const { token } = await signUp(request, "Хайлт");
  const auth = { authorization: `Bearer ${token}`, ...CSRF };
  const name = `Туршилтын чийгшүүлэх ${Date.now()}`;
  const p = await request.post("/api/products", {
    headers: auth,
    data: { name, brand: "TestBrand", category: "skincare" },
  });
  const id = (await p.json()).id as string;
  await request.post("/api/reviews", {
    headers: auth,
    data: { productId: id, rating: 5, body: "Хуурай арьсанд маш сайн шингэдэг", consent: true },
  });
  for (const q of ["нүүрний тос", "nuurnii tos"]) {
    const r = await (await request.get(`/api/dev/search-products?q=${encodeURIComponent(q)}`)).json();
    expect(
      r.items.map((x: { id: string }) => x.id),
      q,
    ).toContain(id);
  }
  // Нэр/брэндээр хайлт хэвээр ажиллана
  const byBrand = await (await request.get("/api/dev/search-products?q=TestBrand")).json();
  expect(byBrand.items.map((x: { id: string }) => x.id)).toContain(id);
});

test('chat: "Бензин хаанаас авах вэ" бол газрын асуулт, бэлэн дүрмээр, барааны товчгүй', async ({ page }) => {
  await signUp(page.request, "Бензин");
  await page.goto("/chat");
  for (const q of ["Бензин хаанаас авах вэ", "Эм хаанаас авах вэ"]) {
    await send(page, q);
    await expect(lastBot(page)).toHaveAttribute("data-source", "rules");
    await expect(lastBot(page).getByRole("button", { name: "⭐ Бараанд review үлдээх" })).toHaveCount(0);
  }
});

test("барааны review цонх жижиг утасны дэлгэцэнд багтаж, гүйлгэж болно", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await signUp(page.request, "Жижиг");
  await page.goto("/chat");
  await send(page, "Барааны review яаж хийх вэ?");
  await lastBot(page).getByRole("button", { name: "⭐ Бараанд review үлдээх" }).click();
  const dialog = page.getByRole("dialog", { name: "Review үлдээх" });
  await expect(dialog.getByLabel("Барааны нэр")).toBeVisible();
  // fade-up хөдөлгөөн дуусахыг хүлээнэ
  await expect
    .poll(async () => {
      const b = (await dialog.boundingBox())!;
      return b.y >= 0 && b.y + b.height <= 641;
    })
    .toBe(true);
  await dialog.getByRole("button", { name: "Нийтлэх" }).scrollIntoViewIfNeeded();
  await expect(dialog.getByRole("button", { name: "Нийтлэх" })).toBeInViewport();
});
