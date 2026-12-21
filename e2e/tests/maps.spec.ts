import { expect, type Page, test } from "@playwright/test";
import { randomUbPoint, seedPlace, signUp } from "./helpers";

// Анхдагч: нээлттэй зураг (osm) дээр газрын тэмдэглэгээ гарна. MAP_PROVIDER=google бол key-ээс хамаарна.
async function expectMap(page: Page, cfg: { mapProvider: string; mapsKey: string | null }, name?: string) {
  if (cfg.mapProvider === "osm") {
    const map = page.getByTestId("place-map").last();
    await expect(map).toHaveAttribute("data-provider", "osm");
    if (name) await expect(map.getByRole("button", { name })).toBeVisible();
    else await expect(map.getByTestId("map-marker").first()).toBeVisible();
  } else if (cfg.mapsKey) await expect(page.getByTestId("place-map").last()).toBeVisible();
  else await expect(page.getByTestId("map-fallback").last()).toContainText("Газрын зураг идэвхжээгүй");
}

test("газрын хуудас: Google Maps холбоос, газрын зураг", async ({ page, request }) => {
  const cfg = await (await request.get("/api/config/public")).json();
  expect(cfg.mapProvider).toBe("osm");
  const point = randomUbPoint();
  const name = `E2E Map ${Date.now()}`;
  const id = await seedPlace(request, { name, category: "food", ...point });

  await page.goto(`/places/${id}`);
  await expect(page.getByRole("heading", { name })).toBeVisible();
  const coords = `${point.latitude},${point.longitude}`;
  await expect(page.getByRole("link", { name: "Google Maps-д нээх" }).first()).toHaveAttribute(
    "href",
    `https://www.google.com/maps/search/?api=1&query=${coords}`,
  );
  await expect(page.getByRole("link", { name: "Чиглэл авах" }).first()).toHaveAttribute(
    "href",
    `https://www.google.com/maps/dir/?api=1&destination=${coords}`,
  );
  await expectMap(page, cfg, name);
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
  await expect(page.getByTestId("location-chip")).toHaveAttribute("data-source", "gps");
  await page.getByTestId("chat-input").fill("Ойрхон кофе");
  await page.getByRole("button", { name: "Илгээх" }).click();
  await expect(page.getByTestId("place-card").first()).toContainText(name);
  await page.getByRole("button", { name: "🗺️ Зураг дээр харах" }).click();
  await expectMap(page, cfg, name);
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
  await page.getByRole("button", { name: "🗺️ Зураг", exact: true }).click();
  await expectMap(page, cfg, name);
});
