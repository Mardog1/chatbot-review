import { expect, type Page, test } from "@playwright/test";
import { randomUbPoint, seedPlace, signUp } from "./helpers";

const lastBot = (page: Page) => page.getByTestId("bot-msg").last();
async function send(page: Page, text: string) {
  await page.getByTestId("chat-input").fill(text);
  await page.getByRole("button", { name: "Илгээх" }).click();
}

test("фитнесс, спорт заал: chat бэлэн дүрмээр ойрын gym-ийг олно, нүүр хуудсанд ангилал харагдана", async ({
  page,
  context,
}) => {
  const point = randomUbPoint();
  const gym = `E2E Фитнесс ${Date.now()}`;
  await seedPlace(page.request, {
    name: gym,
    category: "gym",
    latitude: point.latitude + 0.001,
    longitude: point.longitude,
  });
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation(point);
  await signUp(page.request, "Gym");

  await page.goto("/chat");
  for (const q of ["Ойрхон фитнесс", "gym haana baina", "биеийн тамирын заал"]) {
    await send(page, q);
    await expect(lastBot(page)).toHaveAttribute("data-source", "rules");
    await expect(lastBot(page).getByTestId("place-card").filter({ hasText: gym })).toHaveCount(1);
  }

  await page.goto("/");
  await page.getByTestId("more-categories").click();
  await expect(page.getByText("Фитнесс", { exact: true }).first()).toBeVisible();
});

test('баар, эмнэлэг, авто, банк, үйлчилгээ: chat бэлэн дүрмээр олно, "бараа" гэдэг баар болохгүй', async ({
  page,
  context,
}) => {
  const point = randomUbPoint();
  const n = Date.now();
  const cases = [
    { category: "bar", name: `E2E Паб ${n}`, q: "Ойрхон баар" },
    { category: "health", name: `E2E Шүдний ${n}`, q: "shudnii emneleg haana bna" },
    { category: "auto", name: `E2E Угаалга ${n}`, q: "Машин угаалга" },
    { category: "bank", name: `E2E Банк ${n}`, q: "ATM хаана байна" },
    { category: "service", name: `E2E Хими ${n}`, q: "hims tseverlegee oirhon" },
  ];
  for (const c of cases)
    await seedPlace(page.request, {
      name: c.name,
      category: c.category,
      latitude: point.latitude + 0.001,
      longitude: point.longitude,
    });
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation(point);
  await signUp(page.request, "Үйлчилгээ");
  await page.goto("/chat");
  for (const c of cases) {
    await send(page, c.q);
    await expect(lastBot(page), c.q).toHaveAttribute("data-source", "rules");
    await expect(lastBot(page).getByTestId("place-card").filter({ hasText: c.name }), c.q).toHaveCount(1);
  }
  await send(page, "goo saihnii baraanii suggest ug");
  await expect(lastBot(page).getByTestId("place-card")).toHaveCount(0);
});

test("дэд төрөл: шүдний эмнэлэг, машин засвар, үсчин эхэнд гарна; ангиллын нэртэй газар байршлыг солихгүй", async ({
  page,
  context,
}) => {
  const point = randomUbPoint();
  const n = Date.now();
  const near = { latitude: point.latitude + 0.001, longitude: point.longitude };
  const far = { latitude: point.latitude + 0.004, longitude: point.longitude };
  const seed = (name: string, category: string, kind: string, at: typeof near) =>
    page.request.post("/api/dev/places", {
      data: { sourceId: `${name}-${n}`, name, category, kind, lat: at.latitude, lng: at.longitude },
    });
  await seed(`E2E Клиник ${n}`, "health", "clinic", near);
  await seed(`E2E Smile ${n}`, "health", "dentist", far);
  await seed(`E2E Угаалга ${n}`, "auto", "car_wash", near);
  await seed(`E2E Auto ${n}`, "auto", "car_repair", far);
  await seed(`E2E Tyre ${n}`, "auto", "tyres", far);
  await seed(`E2E Unitel ${n}`, "shop", "mobile_phone", near);
  await seed(`E2E Хүнс ${n}`, "shop", "convenience", far);
  await seed(`E2E Шуудан ${n}`, "service", "post_office", near);
  await seed(`E2E Vet ${n}`, "service", "veterinary", far);
  await seed(`E2E Shoe ${n}`, "service", "shoe_repair", far);
  await seed(`E2E Гоо ${n}`, "beauty", "beauty", near);
  await seed(`E2E Hair ${n}`, "beauty", "hairdresser", far);
  // Яг ангиллын нэртэй газар (OSM-д "Машин угаалга" нэртэй газар бий)
  await seed("Машин угаалга", "auto", "car_wash", far);
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation(point);
  await signUp(page.request, "Дэд төрөл");
  await page.goto("/chat");
  for (const [q, first] of [
    ["Шүдний эмнэлэг", `E2E Smile ${n}`],
    ["Машин засвар", `E2E Auto ${n}`],
    ["uschin haana bna", `E2E Hair ${n}`],
    ["Дугуй засвар", `E2E Tyre ${n}`],
    ["Хүнсний дэлгүүр", `E2E Хүнс ${n}`],
    ["Компьютер засвар", `E2E Unitel ${n}`],
    ["Мал эмнэлэг", `E2E Vet ${n}`],
    ["Гутал засвар", `E2E Shoe ${n}`],
  ] as const) {
    await send(page, q);
    await expect(lastBot(page), q).toHaveAttribute("data-source", "rules");
    await expect(lastBot(page).getByTestId("place-card").first(), q).toContainText(first);
  }
  await send(page, "Засвар хаана байна");
  await expect(lastBot(page)).toContainText("Юу засуулах вэ?");
  await send(page, "Машин угаалга");
  await expect(lastBot(page)).toHaveAttribute("data-source", "rules");
  await expect(lastBot(page)).not.toContainText("орчмоос хайя");
  await expect(lastBot(page)).not.toContainText("Хэд хэдэн газар таарлаа");
  await expect(lastBot(page).getByTestId("place-card").first()).toContainText(`E2E Угаалга ${n}`);
});

test("ижил нэртэй, ойролцоо (OSM цэг ба барилга) газар жагсаалтад нэг л удаа гарна", async ({ request }) => {
  const point = randomUbPoint();
  const name = `E2E Өргөө II ${Date.now()}`;
  await seedPlace(request, { name, category: "cinema", ...point });
  await seedPlace(request, { name, category: "cinema", latitude: point.latitude + 0.0002, longitude: point.longitude });
  const r = await (
    await request.get(`/api/places?lat=${point.latitude}&lng=${point.longitude}&category=cinema`)
  ).json();
  expect(r.items.filter((p: { name: string }) => p.name === name)).toHaveLength(1);
});

test('24 цагийн газар: "24 цагийн эмийн сан", "Шөнө ажилладаг газар" зөвхөн 24/7 газрыг 🌙 тэмдэгтэй гаргана', async ({
  page,
  context,
}) => {
  const point = randomUbPoint();
  const n = Date.now();
  const at = (d: number) => ({ lat: point.latitude + d, lng: point.longitude });
  await page.request.post("/api/dev/places", {
    data: { sourceId: `ph-${n}`, name: `E2E Энгийн эм ${n}`, category: "pharmacy", ...at(0.0005) },
  });
  await page.request.post("/api/dev/places", {
    data: { sourceId: `ph24-${n}`, name: `E2E 24 эм ${n}`, category: "pharmacy", openingHours: "24/7", ...at(0.003) },
  });
  await page.request.post("/api/dev/places", {
    data: { sourceId: `gs-${n}`, name: `GS25 E2E ${n}`, category: "shop", ...at(0.002) },
  });
  // "24 цаг" нэртэй дэлгүүр байсан ч "24 цагийн ..." асуулт байршил солихгүй.
  await page.request.post("/api/dev/places", {
    data: { sourceId: `24c-${n}`, name: "24 цаг", category: "shop", ...at(0.03) },
  });
  await page.request.post("/api/dev/places", {
    data: { sourceId: `cu-${n}`, name: `CU E2E ${n}`, category: "shop", ...at(0.0003) },
  });
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation(point);
  await signUp(page.request, "24 цаг");
  await page.goto("/chat");

  await send(page, "24 цагийн эмийн сан");
  await expect(lastBot(page)).toHaveAttribute("data-source", "rules");
  await expect(lastBot(page)).not.toContainText("орчмоос хайя");
  const cards = lastBot(page).getByTestId("place-card");
  await expect(cards.first()).toContainText(`E2E 24 эм ${n}`);
  await expect(cards.first().getByTestId("open24")).toBeVisible();
  await expect(cards.filter({ hasText: `E2E Энгийн эм ${n}` })).toHaveCount(0);

  await send(page, "Шөнө ажилладаг газар");
  await expect(
    lastBot(page)
      .getByTestId("place-card")
      .filter({ hasText: `GS25 E2E ${n}` }),
  ).toHaveCount(1);
  await expect(
    lastBot(page)
      .getByTestId("place-card")
      .filter({ hasText: `E2E Энгийн эм ${n}` }),
  ).toHaveCount(0);

  // "GS" гэвэл ойрхон CU биш, GS25 гарна.
  await send(page, "GS хаана байна");
  await expect(lastBot(page).getByTestId("place-card").first()).toContainText(`GS25 E2E ${n}`);
  await expect(
    lastBot(page)
      .getByTestId("place-card")
      .filter({ hasText: `CU E2E ${n}` }),
  ).toHaveCount(0);

  // "24 цагийн шатахуун" бараа биш: дүрмээр, барааны товчгүй.
  await send(page, "24 цагийн шатахуун");
  await expect(lastBot(page)).toHaveAttribute("data-source", "rules");
  await expect(lastBot(page).getByRole("button", { name: "⭐ Бараанд review үлдээх" })).toHaveCount(0);
});

test("PC тоглоом, караоке: chat бэлэн дүрмээр олно, нүүр хуудсанд ангилал бий", async ({ page, context }) => {
  const point = randomUbPoint();
  const n = Date.now();
  const at = (d: number) => ({ lat: point.latitude + d, lng: point.longitude });
  await page.request.post("/api/dev/places", {
    data: { sourceId: `pc-${n}`, name: `E2E PC Game ${n}`, category: "game", kind: "internet_cafe", ...at(0.003) },
  });
  await page.request.post("/api/dev/places", {
    data: { sourceId: `kr-${n}`, name: `E2E Караоке ${n}`, category: "karaoke", kind: "karaoke_box", ...at(0.004) },
  });
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation(point);
  await signUp(page.request, "PC");
  await page.goto("/chat");
  for (const [q, first] of [
    ["Ойрхон PC", `E2E PC Game ${n}`],
    ["karaoke haana bna", `E2E Караоке ${n}`],
    ["Тоглоомын газар", `E2E PC Game ${n}`],
  ] as const) {
    await send(page, q);
    await expect(lastBot(page), q).toHaveAttribute("data-source", "rules");
    await expect(lastBot(page).getByTestId("place-card").first(), q).toContainText(first);
  }
  // "24 цагийн PC": караоке холилдохгүй
  await page.request.post("/api/dev/places", {
    data: {
      sourceId: `kr24-${n}`,
      name: `E2E Караоке 24 ${n}`,
      category: "karaoke",
      kind: "karaoke_box",
      openingHours: "24/7",
      ...at(0.001),
    },
  });
  await send(page, "24 цагийн PC");
  await expect(
    lastBot(page)
      .getByTestId("place-card")
      .filter({ hasText: `E2E Караоке 24 ${n}` }),
  ).toHaveCount(0);
  await page.goto("/");
  // Гол ангилал харагдана, бусад нь "Бусад" дарахад дэлгэгдэнэ.
  const tiles = page.getByTestId("category-tiles");
  await expect(tiles.getByText("Хоол", { exact: true })).toBeVisible();
  await expect(tiles.getByText("Караоке", { exact: true })).toHaveCount(0);
  await page.getByTestId("more-categories").click();
  await expect(tiles.getByText("Караоке", { exact: true })).toBeVisible();
  await expect(tiles.getByText("PC тоглоом", { exact: true })).toBeVisible();
  await tiles.getByText("Караоке", { exact: true }).click();
  await page.getByTestId("more-categories").click();
  // Сонгосон ангилал хураасан ч харагдсаар байна.
  await expect(tiles.getByText("Караоке", { exact: true })).toBeVisible();
  // Ганц tile дутуу мөрөнд үлдэхгүй: 7 ангилал + "Бусад" = 8.
  await expect(tiles.locator("button")).toHaveCount(8);
});

test('"gym-ийн supplement зардаг газар" нь фитнесс заал биш, спорт хоолны дэлгүүр гаргана', async ({
  page,
  context,
}) => {
  const point = randomUbPoint();
  const n = Date.now();
  const gym = `E2E Заал ${n}`;
  const supp = `E2E Нутришн ${n}`;
  await seedPlace(page.request, {
    name: gym,
    category: "gym",
    latitude: point.latitude + 0.0005,
    longitude: point.longitude,
  });
  await page.request.post("/api/dev/places", {
    data: {
      sourceId: `supp-${n}`,
      name: supp,
      category: "shop",
      kind: "nutrition_supplements",
      lat: point.latitude + 0.002,
      lng: point.longitude,
    },
  });
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation(point);
  await signUp(page.request, "Supp");
  await page.goto("/chat");
  for (const q of ["gym-nii nemelt supplement zardag gazar sanal bolgo", "Протеин хаанаас авах вэ"]) {
    await send(page, q);
    const cards = lastBot(page).getByTestId("place-card");
    await expect(cards.first()).toContainText(supp);
    await expect(cards.filter({ hasText: gym })).toHaveCount(0);
  }
});
