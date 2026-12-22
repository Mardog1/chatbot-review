import { type APIRequestContext, expect, test } from "@playwright/test";
import { CSRF, isolatedUbPoint, signUp } from "./helpers";

// Хаагдсан газрыг нуух (decision 0021). Тестийн газрууд isolatedUbPoint-д: бусад тестийн хайлтад харагдахгүй.

const nearbyNames = async (request: APIRequestContext, p: { latitude: number; longitude: number }) => {
  const res = await request.get(`/api/places?lat=${p.latitude}&lng=${p.longitude}&category=cafe`);
  return ((await res.json()) as { items: { name: string }[] }).items.map((x) => x.name);
};

const seed = async (request: APIRequestContext, data: Record<string, unknown>) => {
  const res = await request.post("/api/dev/places", { data });
  expect(res.status()).toBe(201);
  return ((await res.json()) as { id: string }).id;
};

test('"Хаагдсан" мэдэгдэл: нэг хүн нууж чадахгүй (баталгаагүй), хоёр хүн → нуугдана, газрын хуудсанд анхааруулга', async ({
  page,
  request,
}) => {
  const p = isolatedUbPoint();
  const n = Date.now();
  const name = `E2E Хаагдах кафе ${n}`;
  const id = await seed(page.request, {
    sourceId: `close-${n}`,
    name,
    category: "cafe",
    lat: p.latitude,
    lng: p.longitude,
  });
  expect(await nearbyNames(page.request, p)).toContain(name);

  // 1-р хэрэглэгч UI-аар мэдэгдэнэ.
  await signUp(page.request, "Мэдэгдэгч");
  await page.goto(`/places/${id}`);
  await expect(page.getByTestId("place-status")).toHaveCount(0);
  await page.getByTestId("report-closed").click();
  await expect(page.getByTestId("report-thanks")).toBeVisible();
  await expect(page.getByTestId("report-closed")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("place-status")).toHaveAttribute("data-status", "unverified");
  expect(await nearbyNames(page.request, p)).toContain(name);

  // 2-р хэрэглэгч API-аар: газар хайлтаас нуугдана, хуудас нь нээгдсээр.
  const second = await signUp(request, "Хоёрдугаар");
  const res = await request.post(`/api/places/${id}/report`, {
    headers: { ...CSRF, authorization: `Bearer ${second.token}` },
    data: { kind: "closed" },
  });
  expect(res.status()).toBe(200);
  expect((await res.json()).status).toBe("likely_closed");
  // Community-д газар сонгох нэрийн хайлтад ч гарахгүй
  await seed(page.request, {
    sourceId: `x-${n}`,
    name: `E2E Шинэчлэл ${n}`,
    category: "cafe",
    lat: p.latitude,
    lng: p.longitude,
  });
  const found = await (await request.get(`/api/places/search?q=${encodeURIComponent(name)}`)).json();
  expect(found.items).toEqual([]);
  expect(await nearbyNames(page.request, p)).not.toContain(name);
  await page.reload();
  await expect(page.getByTestId("place-status")).toHaveAttribute("data-status", "likely_closed");

  // 1-р хэрэглэгч саналаа "ажиллаж байна" болгож солино: нэг хүн нэг санал.
  await page.getByTestId("report-open").click();
  await expect(page.getByTestId("report-open")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("place-status")).toHaveCount(0);
  expect(await nearbyNames(page.request, p)).toContain(name);

  // Нэвтрээгүй хүн мэдэгдэж чадахгүй.
  const anon = await request.post(`/api/places/${id}/report`, { headers: CSRF, data: { kind: "closed" } });
  expect([401, 403]).toContain(anon.status());
});

test("эх сурвалжийн tag (OSM disused) ба нэрэнд 'хаагдсан' гэсэн газар хайлтаас нуугдана, баталгаагүй нь доор", async ({
  page,
}) => {
  const p = isolatedUbPoint();
  const n = Date.now();
  const at = (d: number) => ({ lat: p.latitude + d, lng: p.longitude });
  const disused = await seed(page.request, {
    sourceId: `disused-${n}`,
    name: `E2E Хуучин кафе ${n}`,
    category: "cafe",
    raw: { tags: { amenity: "cafe", disused: "yes" } },
    ...at(0),
  });
  const marked = await seed(page.request, {
    sourceId: `marked-${n}`,
    name: `E2E Сонгино кафе (хаагдсан) ${n}`,
    category: "cafe",
    ...at(0.0002),
  });
  // OSM-д 2017 оноос хойш засваргүй, утас/вэб/цаггүй, өөр эх сурвалжгүй: харагдана, гэхдээ баталгаатай газрын дараа.
  // Нэрийн эхний үг давтагдашгүй: "E2E ..." эхлэлтэй 5+ газар сүлжээ гэж тооцогдоно.
  const old = await seed(page.request, {
    sourceId: `old-${n}`,
    name: `Удаан засваргүй E2E кафе ${n}`,
    category: "cafe",
    raw: { tags: { amenity: "cafe" }, ts: "2017-03-01T00:00:00Z" },
    ...at(0.001),
  });
  const fresh = await seed(page.request, {
    sourceId: `fresh-${n}`,
    name: `E2E Шинэ кафе ${n}`,
    category: "cafe",
    raw: { tags: { amenity: "cafe" }, ts: new Date().toISOString() },
    ...at(0.0015),
  });
  // Монголоос гарсан сүлжээ (Circle K, эзэмшигч 2026-12-22).
  const circleK = await seed(page.request, {
    sourceId: `circlek-${n}`,
    name: `Circle K E2E ${n}`,
    category: "cafe",
    ...at(0.0003),
  });
  const refresh = await page.request.post("/api/dev/places-status/refresh", {
    data: { ids: [disused, marked, old, fresh, circleK] },
  });
  expect(refresh.status()).toBe(200);
  expect((await refresh.json()).counts).toEqual({
    "closed:osm_disused": 1,
    "closed:name_marker": 1,
    "closed:brand_defunct": 1,
    "unverified:old_osm_edit": 1,
    "open:ok": 1,
  });

  const names = await nearbyNames(page.request, p);
  expect(names).not.toContain(`E2E Хуучин кафе ${n}`);
  expect(names).not.toContain(`E2E Сонгино кафе (хаагдсан) ${n}`);
  expect(names).not.toContain(`Circle K E2E ${n}`);
  // Баталгаагүй нь ~110 м зайтай ч ~170 м зайтай баталгаатай газрын дараа гарна (зайг 2 дахин тооцно).
  expect(names.indexOf(`E2E Шинэ кафе ${n}`)).toBeGreaterThanOrEqual(0);
  expect(names.indexOf(`E2E Шинэ кафе ${n}`)).toBeLessThan(names.indexOf(`Удаан засваргүй E2E кафе ${n}`));

  await page.goto(`/places/${disused}`);
  await expect(page.getByTestId("place-status")).toHaveAttribute("data-status", "closed");
  await page.goto(`/places/${old}`);
  await expect(page.getByTestId("place-status")).toHaveAttribute("data-status", "unverified");
});
