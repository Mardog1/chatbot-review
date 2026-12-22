import { type APIRequestContext, expect, test } from "@playwright/test";
import { CSRF, isolatedUbPoint, signUp } from "./helpers";

// Foursquare эх сурвалж (decision 0029): шинэ газар "Шалгаагүй" болж доор эрэмбэлэгдэнэ, хаагдсан тэмдэглэгээ газрыг нуухгүй.
// Import script-тэй ижил mergeExternal + status refresh-ийг /dev endpoint-оор шалгана.

const FRESH = { date_refreshed: "2026-05-06", date_closed: "", unresolved_flags: "" };

const merge = async (request: APIRequestContext, data: Record<string, unknown>) => {
  const res = await request.post("/api/dev/places-merge", { data });
  expect(res.status()).toBe(201);
  return (await res.json()) as { id: string; merged: boolean; isNew: boolean };
};
const refresh = async (request: APIRequestContext, ids: string[]) => {
  const res = await request.post("/api/dev/places-status/refresh", { data: { ids } });
  expect(res.status()).toBe(200);
  return ((await res.json()) as { counts: Record<string, number> }).counts;
};

test("зөвхөн Foursquare-д байгаа газар шалгаагүй, ойр байсан ч баталгаатайгийн доор; 'ажиллаж байна' мэдэгдэл нээнэ", async ({
  page,
}) => {
  const p = isolatedUbPoint();
  const n = Date.now();
  const only = await merge(page.request, {
    source: "test-foursquare",
    sourceId: `fsq-${n}`,
    name: `E2E Шинэ кофе ${n}`,
    category: "cafe",
    lat: p.latitude + 0.001,
    lng: p.longitude,
    raw: FRESH,
  });
  expect(only).toMatchObject({ merged: false, isNew: true });
  const known = await page.request.post("/api/dev/places", {
    data: {
      sourceId: `known-${n}`,
      name: `E2E Танил кафе ${n}`,
      category: "cafe",
      lat: p.latitude - 0.0014,
      lng: p.longitude,
    },
  });
  expect(known.status()).toBe(201);
  expect(await refresh(page.request, [only.id])).toEqual({ "unverified:foursquare_only": 1 });

  const near = await page.request.get(`/api/places?lat=${p.latitude}&lng=${p.longitude}&category=cafe`);
  const names = ((await near.json()) as { items: { name: string }[] }).items.map((x) => x.name);
  expect(names.indexOf(`E2E Танил кафе ${n}`)).toBeGreaterThanOrEqual(0);
  expect(names.indexOf(`E2E Шинэ кофе ${n}`)).toBeGreaterThan(names.indexOf(`E2E Танил кафе ${n}`));

  await page.goto(`/places/${only.id}`);
  await expect(page.getByTestId("place-status")).toHaveAttribute("data-status", "unverified");

  const user = await signUp(page.request, "Очсон хүн");
  const report = await page.request.post(`/api/places/${only.id}/report`, {
    headers: { ...CSRF, authorization: `Bearer ${user.token}` },
    data: { kind: "open" },
  });
  expect(report.status()).toBe(200);
  expect((await report.json()).status).toBe("open");
});

test("Foursquare хаагдсан гэсэн ч өөр эх сурвалжтай газар нуугдахгүй, шалгаагүй болно", async ({ page }) => {
  const p = isolatedUbPoint();
  const n = Date.now();
  const name = `E2E Эргэлзээтэй кафе ${n}`;
  const place = { name, category: "cafe", lat: p.latitude, lng: p.longitude };
  const seeded = await page.request.post("/api/dev/places", { data: { ...place, sourceId: `doubt-${n}` } });
  const id = ((await seeded.json()) as { id: string }).id;
  const row = { ...place, source: "test-foursquare", sourceId: `fsq-closed-${n}` };
  expect(await merge(page.request, { ...row, raw: { ...FRESH, date_closed: "2025-10-15" } })).toEqual({
    id,
    merged: true,
    isNew: true,
  });
  expect(await refresh(page.request, [id])).toEqual({ "unverified:foursquare_closed": 1 });
  const near = await page.request.get(`/api/places?lat=${p.latitude}&lng=${p.longitude}&category=cafe`);
  expect(((await near.json()) as { items: { name: string }[] }).items.map((x) => x.name)).toContain(name);
  await page.goto(`/places/${id}`);
  await expect(page.getByTestId("place-status")).toHaveAttribute("data-status", "unverified");

  // Дараагийн release-д хаагдсан тэмдэглэгээ арилбал буцаж нээгдэнэ.
  await merge(page.request, { ...row, raw: FRESH });
  await refresh(page.request, [id]);
  await page.reload();
  await expect(page.getByTestId("place-status")).toHaveCount(0);
});
