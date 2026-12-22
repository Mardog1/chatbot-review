import { expect, test } from "@playwright/test";
import { isolatedUbPoint } from "./helpers";

// Өгөгдөл цэвэрлэх pipeline (decision 0018): брэндийн сайтын салбар → стандартчилах → OSM газартай брэндийн нэрээр
// нэгтгэх → талбарыг эх сурвалжийн эрэмбээр сонгох; эргэлзээтэй давхардал шалгах дараалалд орно.
test("Салбарын мөр цэвэрлэгдэж, OSM-ийн газартай нэгтгэгдэн брэндийн мэдээллээр баяжина", async ({ page }) => {
  const p = isolatedUbPoint();
  const n = Date.now() % 100000;
  const osm = await page.request.post("/api/dev/places", {
    data: {
      sourceId: `tdb-${n}`,
      name: `Худалдаа хөгжлийн банк E2E${n}`,
      category: "bank",
      kind: "bank",
      lat: p.latitude,
      lng: p.longitude,
    },
  });
  const osmId = (await osm.json()).id as string;
  const lat = p.latitude + 0.0004; // ~45 м
  const row = {
    source: "tdbm.mn",
    source_id: `e2e-${n}`,
    name: `ХХБ Тест${n} салбар`,
    kind: "bank",
    lat: String(lat),
    lng: String(p.longitude),
    address: "БЗД, 15-р хороолол,  7-р хороо",
    phone: "7000-8978, 7000-8979",
    opening_hours: "ДАВАА-БААСАН 9:00-17:00, Бямба-Ням амарна",
    source_url: "https://www.tdbm.mn/mn/branches",
  };
  const res = await page.request.post("/api/dev/branch-row", { data: row });
  expect(res.status()).toBe(201);
  expect(await res.json()).toEqual({ id: osmId, merged: true, isNew: true });

  const { place } = await (await page.request.get(`/api/places/${osmId}`)).json();
  // Брэндийн албан ёсны нэр, координат, утас, цаг давуу; хаяг, утас, цаг стандарт хэлбэрт.
  expect(place.name).toBe(`ХХБ Тест${n} салбар`);
  expect(place.lat).toBeCloseTo(lat, 6);
  expect(place.phone).toBe("7000 8978");
  expect(place.address).toBe("Баянзүрх дүүрэг, 15-р хороолол, 7-р хороо");
  expect(place.openingHours).toBe("Mo-Fr 09:00-17:00; Sa,Su off");
  expect(place.sources).toEqual(["brand:test-tdbm.mn", "test"]);

  // Нэг байрны ATM нь салбартай нийлэхгүй.
  const atm = await page.request.post("/api/dev/branch-row", {
    data: { ...row, source_id: `e2e-atm-${n}`, name: `ХХБ ATM Тест${n}`, kind: "atm" },
  });
  const atmBody = await atm.json();
  expect(atmBody.merged).toBe(false);
  expect(atmBody.id).not.toBe(osmId);

  // УБ-ээс гадуурх координат муу мөр гэж хасагдана.
  const far = await page.request.post("/api/dev/branch-row", {
    data: { ...row, source_id: `e2e-far-${n}`, lat: "49.48", lng: "105.95" },
  });
  expect(far.status()).toBe(422);
  expect(await far.json()).toEqual({ skipped: "outsideUb" });

  await page.goto(`/places/${osmId}`);
  await expect(page.getByTestId("place-sources")).toContainText("tdbm.mn (компанийн сайт)");
});

test("Брэндийн салбар: нөхцөлтэй нэр, 300 м хүртэл зөрүү, оператор салбар (service) ба OSM утасны дэлгүүр (shop) нэгтгэгдэнэ", async ({
  page,
}) => {
  const p = isolatedUbPoint();
  const n = Date.now() % 100000;
  const seed = async (data: Record<string, unknown>) =>
    (await (await page.request.post("/api/dev/places", { data })).json()).id as string;
  // OSM: "Төрийн банкны ... салбар" (нөхцөлтэй), брэндийн сайтын цэгээс ~220 м.
  const bankId = await seed({
    sourceId: `sb-${n}`,
    name: `Төрийн банкны E2E${n} салбар`,
    category: "bank",
    kind: "bank",
    lat: p.latitude,
    lng: p.longitude,
  });
  // OSM shop=mobile_phone → "shop".
  const shopId = await seed({
    sourceId: `sky-${n}`,
    name: `Скайтел E2E${n}`,
    category: "shop",
    lat: p.latitude + 0.01,
    lng: p.longitude,
  });
  const row = (over: Record<string, string>) => ({
    kind: "bank",
    lng: String(p.longitude),
    address: "Баянгол дүүрэг",
    phone: "1800-1888",
    opening_hours: "",
    source_url: "https://example.test",
    ...over,
  });
  const bank = await page.request.post("/api/dev/branch-row", {
    data: row({
      source: "statebank.mn",
      source_id: `e2e-sb-${n}`,
      name: `Төрийн банк E2E${n}`,
      lat: String(p.latitude + 0.002),
    }),
  });
  expect(await bank.json()).toMatchObject({ id: bankId, merged: true });
  const sky = await page.request.post("/api/dev/branch-row", {
    data: row({
      source: "skytel.mn",
      source_id: `e2e-sky-${n}`,
      name: `Скайтел E2E${n} салбар`,
      kind: "telecom",
      lat: String(p.latitude + 0.0101),
    }),
  });
  expect(await sky.json()).toMatchObject({ id: shopId, merged: true });
});

test("Эргэлзээтэй давхардал шалгах дараалалд орж, эзэмшигч батлахад нэгтгэгдэнэ", async ({ page }) => {
  const p = isolatedUbPoint();
  const n = Date.now() % 100000;
  const osm = await page.request.post("/api/dev/places", {
    data: {
      sourceId: `ramen-${n}`,
      name: `Ариг Рамён E${n}`,
      category: "food",
      lat: p.latitude,
      lng: p.longitude,
      phone: "9911 2233",
    },
  });
  const osmId = (await osm.json()).id as string;
  // ~100 м, нэр нь бичлэгийн зөрүүтэй (weak): автоматаар нэгтгэхгүй, утас ижил тул дараалалд орно.
  const ov = await page.request.post("/api/dev/places-merge", {
    data: {
      source: "test-overture",
      sourceId: `ov-ramen-${n}`,
      name: `Ариг рамэн E${n}`,
      category: "food",
      lat: p.latitude + 0.0009,
      lng: p.longitude,
      phone: "9911 2233",
      facebook: `https://facebook.com/arig${n}/`,
    },
  });
  const ovBody = await ov.json();
  expect(ovBody.merged).toBe(false);
  await page.request.post("/api/dev/places-merge", {
    data: {
      source: "test-overture",
      sourceId: `ov-ramen-${n}`,
      name: `Ариг рамэн E${n}`,
      category: "food",
      lat: p.latitude + 0.0009,
      lng: p.longitude,
      phone: "9911 2233",
      facebook: `https://facebook.com/arig${n}/`,
    },
  });
  const list = (await (await page.request.get(`/api/dev/merge-candidates?placeId=${ovBody.id}`)).json()).items;
  expect(list).toHaveLength(1);
  expect(list[0]).toMatchObject({ placeId: ovBody.id, targetId: osmId, status: "pending" });
  expect(list[0].score).toBeGreaterThanOrEqual(40);

  const r = await page.request.post("/api/dev/merge-candidates/resolve", {
    data: { placeId: ovBody.id, targetId: osmId, decision: "merge" },
  });
  expect((await r.json()).result).toBe("merged");
  expect((await page.request.get(`/api/places/${ovBody.id}`)).status()).toBe(404);
  const { place } = await (await page.request.get(`/api/places/${osmId}`)).json();
  expect(place.name).toBe(`Ариг Рамён E${n}`);
  expect(place.facebook).toBe(`https://facebook.com/arig${n}/`);
  expect(place.sources).toEqual(["test", "test-overture"]);
  await page.goto(`/places/${osmId}`);
  await expect(page.getByTestId("place-facebook")).toHaveAttribute("href", `https://facebook.com/arig${n}/`);
});
