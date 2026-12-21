import { expect, test } from "@playwright/test";
import { randomUbPoint, seedPlace, signUp } from "./helpers";

test("community: байршилгүй үед хотын төвөөс зайгаар эрэмбэлж, үүнийгээ хэлнэ", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("tab", { name: "Газрууд" }).click();
  const chip = page.getByTestId("location-chip");
  await expect(chip).toHaveAttribute("data-source", "default");
  await expect(chip).toContainText("Хотын төвөөс тооцож байна");
});

test("community: 'Миний ойролцоо' дарахад байршил авч, хамгийн ойрыг эхэнд гаргана", async ({
  page,
  context,
  request,
}) => {
  const point = randomUbPoint();
  const name = `E2E Near ${Date.now()}`;
  await seedPlace(request, { name, category: "shop", ...point });
  await context.setGeolocation(point);
  await page.goto("/");
  await page.getByRole("tab", { name: "Газрууд" }).click();
  await context.grantPermissions(["geolocation"]);
  await page.getByRole("button", { name: "📍 Миний ойролцоо" }).click();
  await expect(page.getByTestId("location-chip")).toHaveAttribute("data-source", "gps");
  // "Дэлгүүр" 2026-12-20-оос "Бусад" дотор (гол ангилалд "Зугаа цэнгэл" орсон).
  await page.getByTestId("more-categories").click();
  await page.getByRole("button", { name: "Дэлгүүр" }).click();
  await expect(page.getByTestId("place-card").first()).toContainText(name);
  await expect(page.getByTestId("place-card").first()).toContainText(" м");
});

test("community: байршлын зөвшөөрөлгүй бол шалтгааныг хэлж, зураг дээрээс сонгуулна", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("tab", { name: "Газрууд" }).click();
  await page.getByRole("button", { name: "📍 Миний ойролцоо" }).click();
  // Headless browser зөвшөөрлийг татгалзсан гэж хариулна (хариугүй үлдвэл 12 секундийн watchdog).
  await expect(page.getByTestId("location-chip").getByRole("alert")).toContainText(/зураг дээрээс сонгоно уу/i, {
    timeout: 15_000,
  });

  await page.getByRole("button", { name: "🗺️ Зураг дээр сонгох" }).click();
  const dialog = page.getByRole("dialog", { name: "Байршил сонгох" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Энэ байршлыг ашиглах" }).click();
  await expect(page.getByTestId("location-chip")).toHaveAttribute("data-source", "manual");
  await expect(page.getByTestId("location-chip")).toContainText("Зураг дээр сонгосон байршил");
});

test("chat API: Улаанбаатараас гадуурх байршилд алдаагүй, хотын төвөөр хайна", async ({ request }) => {
  const { token } = await signUp(request, "Гадна");
  const res = await request.post("/api/chat", {
    headers: { authorization: `Bearer ${token}` },
    data: { messages: [{ role: "user", content: "Ойрхон шатахуун" }], location: { lat: 49.48, lng: 105.95 } },
  });
  expect(res.status()).toBe(200);
  expect(await res.text()).toContain("Улаанбаатараас гадна");
});

test("community: Улаанбаатараас гадуур байвал хотын төвөөс харуулж, тайлбарлана", async ({ page, context }) => {
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({ latitude: 49.48, longitude: 105.95 }); // Дархан орчим
  await page.goto("/");
  await page.getByRole("tab", { name: "Газрууд" }).click();
  await expect(page.getByTestId("location-chip")).toContainText("Улаанбаатараас гадна");
  await expect(page.getByTestId("place-card").first()).toBeVisible();
});

test("байршил: хуудас дахин ачаалахад GPS байршил шинэчлэгдэнэ", async ({ page, context, request }) => {
  const a = randomUbPoint();
  const b = randomUbPoint();
  const name = `E2E Reload ${Date.now()}`;
  await seedPlace(request, { name, category: "cinema", ...b });
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation(a);
  await page.goto("/");
  await page.getByRole("tab", { name: "Газрууд" }).click();
  await expect(page.getByTestId("location-chip")).toHaveAttribute("data-source", "gps");
  await context.setGeolocation(b);
  await page.reload();
  await page.getByRole("button", { name: "Кино" }).click();
  await expect(page.getByTestId("place-card").first()).toContainText(name);
});
