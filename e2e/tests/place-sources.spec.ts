import { expect, test } from "@playwright/test";
import { randomUbPoint } from "./helpers";

// Өөрийн газрын сан (decision 0013): Overture-ийн бичлэг OSM-д байгаа газартай таарвал нэгтгэж утас/вэбийг нөхнө,
// таарахгүй бол шинэ газар болно. E2E-д интернэт байхгүй тул import-ийн нэгтгэх логикийг /dev/places-merge-ээр шалгана.
test("Overture бичлэг ойрхон, ижил нэртэй газартай нэгтгэгдэж утас, эх сурвалж нэмэгдэнэ", async ({ page }) => {
  const p = randomUbPoint();
  const n = Date.now() % 100000;
  const osm = await page.request.post("/api/dev/places", {
    data: { sourceId: `bank-${n}`, name: `Хаан банк E2E${n}`, category: "bank", lat: p.latitude, lng: p.longitude },
  });
  const osmId = (await osm.json()).id as string;

  // 40 м зайтай, латинаар бичсэн ижил нэр → нэгтгэнэ.
  const same = await page.request.post("/api/dev/places-merge", {
    data: {
      source: "test-overture",
      sourceId: `ov-${n}`,
      name: `Khan Bank E2E${n}`,
      category: "bank",
      lat: p.latitude + 0.00036,
      lng: p.longitude,
      phone: "7511 1917",
      website: "https://www.khanbank.com/",
    },
  });
  expect(await same.json()).toEqual({ id: osmId, merged: true, isNew: true });
  // Дахин import хийхэд өмнөх холбоосоо ашиглана (давхар газар үүсэхгүй).
  const again = await page.request.post("/api/dev/places-merge", {
    data: {
      source: "test-overture",
      sourceId: `ov-${n}`,
      name: `Khan Bank E2E${n}`,
      category: "bank",
      lat: p.latitude + 0.00036,
      lng: p.longitude,
    },
  });
  expect(await again.json()).toEqual({ id: osmId, merged: true, isNew: false });

  // Ойрхон ч өөр нэртэй, эсвэл ижил нэртэй ч хол → тусдаа шинэ газар.
  const other = await page.request.post("/api/dev/places-merge", {
    data: {
      source: "test-overture",
      sourceId: `ov2-${n}`,
      name: `Голомт банк E2E${n}`,
      category: "bank",
      lat: p.latitude + 0.0003,
      lng: p.longitude,
    },
  });
  expect((await other.json()).merged).toBe(false);
  const far = await page.request.post("/api/dev/places-merge", {
    data: {
      source: "test-overture",
      sourceId: `ov3-${n}`,
      name: `Khan Bank E2E${n}`,
      category: "bank",
      lat: p.latitude + 0.01,
      lng: p.longitude,
    },
  });
  const farBody = await far.json();
  expect(farBody.merged).toBe(false);
  expect(farBody.id).not.toBe(osmId);

  // Нэр төстэй ч өөр төрлийн газар (түц ба кино театр) нэгтгэгдэхгүй: PC шалгалтад буруу нийлсэн (INCIDENTS 2026-12-19).
  const cinema = await page.request.post("/api/dev/places", {
    data: {
      sourceId: `cin-${n}`,
      name: `Тэнгис${n} кино театр`,
      category: "cinema",
      lat: p.latitude - 0.005,
      lng: p.longitude,
    },
  });
  const cinemaId = (await cinema.json()).id as string;
  const kiosk = await page.request.post("/api/dev/places-merge", {
    data: {
      source: "test-overture",
      sourceId: `ov4-${n}`,
      name: `Тэнгис${n} түц`,
      category: "shop",
      lat: p.latitude - 0.0044,
      lng: p.longitude,
      phone: "9999 0000",
    },
  });
  const kioskBody = await kiosk.json();
  expect(kioskBody.merged).toBe(false);
  expect(kioskBody.id).not.toBe(cinemaId);

  const res = await page.request.get(`/api/places/${osmId}`);
  const { place } = await res.json();
  expect(place.name).toBe(`Хаан банк E2E${n}`);
  expect(place.phone).toBe("7511 1917");
  expect(place.sources).toEqual(["test", "test-overture"]);

  await page.goto(`/places/${osmId}`);
  await expect(page.getByTestId("place-phone")).toHaveAttribute("href", "tel:75111917");
  await expect(page.getByTestId("place-website")).toContainText("khanbank.com");
});
