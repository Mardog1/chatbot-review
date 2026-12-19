import { expect, test, type Page } from "@playwright/test";
import { randomUbPoint, seedPlace, signUp } from "./helpers";

// Google Maps key тохируулсан бол зураг, үгүй бол зураггүй карт (fallback) гарна. Хоёуланг нь шалгана.
async function expectMap(page: Page, hasKey: boolean) {
  if (hasKey) await expect(page.getByTestId("place-map").last()).toBeVisible();
  else await expect(page.getByTestId("map-fallback").last()).toContainText("Газрын зураг идэвхжээгүй");
}

test("газрын хуудас: Google Maps холбоос, газрын зураг", async ({ page, request }) => {
  const cfg = await (await request.get("/api/config/public")).json();
  expect(cfg).toHaveProperty("mapsMapId");
  const point = randomUbPoint();
  const name = `E2E Map ${Date.now()}`;
  const id = await seedPlace(request, { name, category: "food", ...point });

  await page.goto(`/places/${id}`);
  await expect(page.getByRole("heading", { name })).toBeVisible();
  const coords = `${point.latitude},${point.longitude}`;
  await expect(page.getByRole("link", { name: "Google Maps-д нээх" }).first()).toHaveAttribute("href", `https://www.google.com/maps/search/?api=1&query=${coords}`);
  await expect(page.getByRole("link", { name: "Чиглэл авах" }).first()).toHaveAttribute("href", `https://www.google.com/maps/dir/?api=1&destination=${coords}`);
  await expectMap(page, Boolean(cfg.mapsKey));
});

test("chat: санал болгосон газруудыг зураг дээр харна", async ({ page, context, request }) => {
  const cfg = await (await request.get("/api/config/public")).json();
  const point = randomUbPoint();
  const name = `E2E Map Cafe ${Date.now()}`;
  await seedPlace(page.request, { name, category: "cafe", ...point });
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation(point);
  await signUp(page.request, "Газар");

  await page.goto("/chat");
  await expect(page.getByText("Таны байршлаар хайж байна")).toBeVisible();
  await page.getByTestId("chat-input").fill("Ойрхон кофе");
  await page.getByRole("button", { name: "Илгээх" }).click();
  await expect(page.getByTestId("place-card").first()).toContainText(name);
  await page.getByRole("button", { name: "🗺️ Зураг дээр харах" }).click();
  await expectMap(page, Boolean(cfg.mapsKey));
});

test("community: газруудыг жагсаалт эсвэл зургаар харна (нэвтрэлтгүй)", async ({ page, context, request }) => {
  const cfg = await (await request.get("/api/config/public")).json();
  const point = randomUbPoint();
  const name = `E2E Map Pharmacy ${Date.now()}`;
  await seedPlace(request, { name, category: "pharmacy", ...point });
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation(point);

  await page.goto("/");
  await page.getByRole("button", { name: "Эмийн сан" }).click();
  // Байршил мэдэгдэж байгаа тул хамгийн ойрын газар эхэнд гарна
  await expect(page.getByTestId("place-card").first()).toContainText(name);
  await page.getByRole("button", { name: "🗺️ Зураг" }).click();
  await expectMap(page, Boolean(cfg.mapsKey));
});
