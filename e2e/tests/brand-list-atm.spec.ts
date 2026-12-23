import { expect, test } from "@playwright/test";
import { isolatedUbPoint } from "./helpers";

// Брэндийн жагсаалтад байхгүй салбар → likely_closed, харин ATM-ийг нуухгүй (decision 0030):
// банкны ATM-ийн жагсаалт бүрэн биш тул PC дээр ажиллаж буй 3 Төрийн банкны ATM нуугдах байсан.
test("Албан жагсаалтад байхгүй банкны салбар нуугдаж, ATM нь нээлттэй хэвээр үлдэнэ", async ({ page }) => {
  const n = Date.now() % 100000;
  // Жагсаалт "ачаалагдсан" гэж үзэхэд 10+ салбар хэрэгтэй (BRAND_LIST_MIN).
  for (let i = 0; i < 11; i++) {
    const q = isolatedUbPoint();
    const res = await page.request.post("/api/dev/branch-row", {
      data: {
        source: "statebank.mn",
        source_id: `e2e-list-${n}-${i}`,
        name: `Төрийн банк Жагсаалт${n}-${i} салбар`,
        kind: "bank",
        lat: String(q.latitude),
        lng: String(q.longitude),
        address: "Баянгол дүүрэг",
        phone: "1800-1888",
        opening_hours: "",
        source_url: "https://example.test",
      },
    });
    expect(res.status()).toBe(201);
  }
  // Албан салбараас хол (isolatedUbPoint-ийн хүрээнээс ~1 км гадна), randomUbPoint-ийн хүрээнээс 10+ км: эдгээр ATM
  // бусад тестийн "ATM хаана байна" хайлтад гарахгүй (INCIDENTS 2026-12-23: 47.99,106.75 дээр gym.spec-ийг эвдсэн).
  const far = { lat: 47.75, lng: 107.29 };
  const seed = async (name: string, kind: string, dx: number) => {
    const res = await page.request.post("/api/dev/places", {
      data: { sourceId: `${kind}-${n}-${dx}`, name, category: "bank", kind, lat: far.lat, lng: far.lng + dx },
    });
    expect(res.status()).toBe(201);
    return ((await res.json()) as { id: string }).id;
  };
  const branch = await seed(`Төрийн банк Алга${n} салбар`, "bank", 0);
  const atm = await seed(`turiin bank ATM ${n}`, "atm", 0.01);
  const cyr = await seed(`Төрийн банк АТМ-${n}`, "bank", 0.02);

  const res = await page.request.post("/api/dev/places-status/refresh", { data: { ids: [branch, atm, cyr] } });
  expect(res.status()).toBe(200);
  const status = async (id: string) => (await (await page.request.get(`/api/places/${id}`)).json()).place.status;
  expect(await status(branch)).toBe("likely_closed");
  expect(await status(atm)).toBe("open");
  expect(await status(cyr)).toBe("open");
});
