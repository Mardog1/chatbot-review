import { expect, type Page, test } from "@playwright/test";
import { areaPoint, seedArea, seedPlace, signUp, uniqueAreaWord } from "./helpers";

const lastBot = (page: Page) => page.getByTestId("bot-msg").last();

async function send(page: Page, text: string) {
  await page.getByTestId("chat-input").fill(text);
  await page.getByRole("button", { name: "Илгээх" }).click();
}

/** Байршлын нэр ба түүний хажууд (≈200 м) нэг кофе шоп үүсгэнэ. */
async function seedAreaWithCafe(page: Page, kind = "neighbourhood", suffix = " хороолол") {
  const w = uniqueAreaWord();
  const point = areaPoint();
  await seedArea(page.request, { name: `${w.cyr}${suffix}`, kind, ...point });
  const cafe = `E2E Кофе ${w.cyr} ${Date.now()}`;
  await seedPlace(page.request, {
    name: cafe,
    category: "cafe",
    latitude: point.latitude + 0.002,
    longitude: point.longitude,
  });
  return { w, point, cafe, area: `${w.cyr}${suffix}` };
}

test("chat-ын түүх газрын хуудас руу ороод буцахад хадгалагдана, буцах товч chat руу очно", async ({
  page,
  context,
}) => {
  const point = areaPoint();
  const name = `E2E Түүх Шатахуун ${Date.now()}`;
  await seedPlace(page.request, { name, category: "fuel", ...point });
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation(point);
  await signUp(page.request, "Түүх");

  await page.goto("/chat");
  await send(page, "Ойрхон шатахуун");
  await page.getByTestId("place-card").first().getByRole("link").click();
  await expect(page).toHaveURL(/\/places\/[^?]+\?from=chat$/);
  await expect(page.getByRole("heading", { name })).toBeVisible();

  const back = page.getByTestId("back-link");
  await expect(back).toHaveText(/Chat руу буцах/);
  await back.click();
  await expect(page).toHaveURL(/\/chat$/);
  await expect(page.getByTestId("user-msg")).toHaveText(["Ойрхон шатахуун"]);
  await expect(page.getByTestId("place-card").first()).toContainText(name);

  // "Шинэ chat" түүхийг цэвэрлэнэ.
  await page.reload();
  await expect(page.getByTestId("user-msg")).toHaveCount(1);
  await page.getByTestId("new-chat").click();
  await page.getByTestId("new-chat-delete").click();
  await expect(page.getByTestId("user-msg")).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("heading", { name: /^Сайн байна уу/ })).toBeVisible();
});

test('chat: "...хороололд байна" гэж бичихэд байршил тогтоож, өмнөх асуултыг тэр орчмоос хайна', async ({ page }) => {
  const { cafe, area } = await seedAreaWithCafe(page);
  await signUp(page.request, "Байршил");
  await page.goto("/chat");

  await send(page, "Ойрхон кофе шоп");
  await expect(lastBot(page)).toContainText("Хаана байгаагаа бичвэл");
  await send(page, `Би ${area}д байна`);
  await expect(lastBot(page)).toContainText(`${area} орчмоос хайя`);
  await expect(lastBot(page).getByTestId("place-card").filter({ hasText: cafe })).toHaveCount(1);
  const chip = page.getByTestId("location-chip");
  await expect(chip).toHaveAttribute("data-source", "chat");
  await expect(chip).toContainText(`${area} орчим`);
});

test('chat: латинаар "... horoolold kofe" гэж бичихэд ч байршлыг таньна', async ({ page }) => {
  const { w, cafe, area } = await seedAreaWithCafe(page);
  await signUp(page.request, "Latin");
  await page.goto("/chat");
  await send(page, `${w.lat} horoolold oirhon kofe`);
  await expect(lastBot(page)).toContainText(`${area} орчмоос хайя`);
  await expect(lastBot(page).getByTestId("place-card").filter({ hasText: cafe })).toHaveCount(1);
});

test("chat: ижил нэртэй хоёр газар таарвал таамаглахгүй, аль нь болохыг асууна", async ({ page }) => {
  const w = uniqueAreaWord();
  const a = areaPoint();
  await seedArea(page.request, { name: `${w.cyr} зах`, kind: "marketplace", latitude: 47.92, longitude: 106.85 });
  await seedArea(page.request, { name: `${w.cyr} зах`, kind: "marketplace", latitude: 47.92, longitude: 107.0 });
  void a;
  await signUp(page.request, "Сонголт");
  await page.goto("/chat");

  await send(page, `${w.cyr} зах дээр байна`);
  await expect(lastBot(page)).toContainText("Аль нь вэ");
  const choices = lastBot(page).getByTestId("location-choices").getByRole("button");
  await expect(choices).toHaveCount(2);
  await expect(choices.first()).toContainText(`${w.cyr} зах (төвөөс`);
  await choices.first().click();
  await expect(lastBot(page)).toContainText("орчмоос хайя");
  await expect(page.getByTestId("location-chip")).toHaveAttribute("data-source", "chat");
});

test('chat: "байршил буруу байна" гэвэл хаана байгааг асууж, хариултаас байршил авна', async ({ page }) => {
  const { area, cafe } = await seedAreaWithCafe(page);
  await signUp(page.request, "Буруу");
  await page.goto("/chat");

  await send(page, "Кофе шоп");
  await send(page, "Байршил буруу байна");
  await expect(lastBot(page)).toContainText("хаана байгаагаа");
  await expect(
    lastBot(page).getByTestId("location-ask").getByRole("button", { name: "🗺️ Зураг дээр сонгох" }),
  ).toBeVisible();

  await send(page, area);
  await expect(lastBot(page)).toContainText(`${area} орчмоос хайя`);
  await expect(lastBot(page).getByTestId("place-card").filter({ hasText: cafe })).toHaveCount(1);

  // Танигдаагүй газрын нэрэнд олдсонгүй гэж хэлээд дахин асууна.
  await send(page, "Зүрхэнбалоримату хороололд байна");
  await expect(lastBot(page)).toContainText("олсонгүй");
  await expect(lastBot(page).getByTestId("location-ask")).toBeVisible();
});

test("chat нээгдэхэд: GPS нарийн бол дахин асуухгүй (байршил аль хэдийн өгсөн)", async ({ page, context }) => {
  const w = uniqueAreaWord();
  const point = areaPoint();
  await seedArea(page.request, { name: `${w.cyr} хороолол`, kind: "neighbourhood", ...point });
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({ latitude: point.latitude + 0.001, longitude: point.longitude, accuracy: 30 });
  await signUp(page.request, "Нарийн");
  await page.goto("/chat");
  await expect(page.getByTestId("location-chip")).toHaveAttribute("data-source", "gps");
  await expect(page.getByRole("heading", { name: /^Сайн байна уу/ })).toBeVisible();
  await page.waitForTimeout(1500);
  await expect(page.getByTestId("bot-msg")).toHaveCount(0);
  await expect(page.getByTestId("location-confirm")).toHaveCount(0);
});

test('chat нээгдэхэд: GPS ойролцоо (>1.5 км) бол "Та ... орчим байна уу?" гэж асууж, Тийм гэвэл дахин асуухгүй', async ({
  page,
  context,
}) => {
  const w = uniqueAreaWord();
  const point = areaPoint();
  const area = `${w.cyr} хороолол`;
  await seedArea(page.request, { name: area, kind: "neighbourhood", ...point });
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({ latitude: point.latitude + 0.001, longitude: point.longitude, accuracy: 3000 });
  await signUp(page.request, "Тийм");

  await page.goto("/chat");
  await expect(lastBot(page)).toContainText(`Та ${area} орчим байна уу?`);
  await page.getByTestId("location-confirm").getByRole("button", { name: "Тийм" }).click();
  await expect(lastBot(page)).toContainText("Юу хайж байна?");
  await expect(page.getByTestId("location-confirm")).toHaveCount(0);

  await page.getByTestId("new-chat").click();
  await page.getByTestId("new-chat-delete").click();
  await page.reload();
  await expect(page.getByRole("heading", { name: /^Сайн байна уу/ })).toBeVisible();
  await expect(page.getByTestId("location-confirm")).toHaveCount(0);
  await expect(page.getByTestId("bot-msg")).toHaveCount(0);
});

test("chat нээгдэхэд: Үгүй гэвэл хаана байгааг асууж, бичсэн газраас хайна", async ({ page, context }) => {
  const { area, cafe } = await seedAreaWithCafe(page);
  const w2 = uniqueAreaWord();
  const p2 = areaPoint();
  await seedArea(page.request, { name: `${w2.cyr} хороолол`, kind: "neighbourhood", ...p2 });
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({ ...p2, accuracy: 3000 });
  await signUp(page.request, "Үгүй");

  await page.goto("/chat");
  await expect(lastBot(page)).toContainText(`Та ${w2.cyr} хороолол орчим байна уу?`);
  await page.getByTestId("location-confirm").getByRole("button", { name: "Үгүй" }).click();
  await expect(lastBot(page)).toContainText("хаана байгаагаа");
  await expect(lastBot(page).getByTestId("location-ask")).toBeVisible();
  await send(page, `${area}д кофе`);
  await expect(lastBot(page)).toContainText(`${area} орчмоос хайя`);
  await expect(lastBot(page).getByTestId("place-card").filter({ hasText: cafe })).toHaveCount(1);
});

test("chat нээгдэхэд: байршил хаалттай бол chat-аар бичихийг хүснэ", async ({ page }) => {
  const { area, cafe } = await seedAreaWithCafe(page);
  await signUp(page.request, "Хаалттай");
  await page.goto("/chat");
  await expect(lastBot(page)).toContainText("Таны байршил унтраалттай байна", { timeout: 20_000 });
  await send(page, `${area} орчим байна`);
  await expect(lastBot(page)).toContainText(`${area} орчмоос хайя`);
  await send(page, "кофе шоп");
  await expect(lastBot(page).getByTestId("place-card").filter({ hasText: cafe })).toHaveCount(1);
});

test.describe("газрын нэр таних", () => {
  test.beforeEach(async ({ page }) => {
    await signUp(page.request, "Нэр");
  });

  test('"Улсын ..." нэрийг товчоор, "...гийн хажууд" гэж бичсэн ч таньна', async ({ page }) => {
    const w = uniqueAreaWord();
    await seedArea(page.request, { name: `Улсын ${w.cyr}`, kind: "theatre", ...areaPoint() });
    await page.goto("/chat");
    await send(page, `${w.cyr}гийн хажууд байна`);
    await expect(lastBot(page)).toContainText(`Улсын ${w.cyr} орчмоос хайя`);
  });

  test("гараар хянасан түгээмэл нэр ижил нэртэй буудлуудаас давуу, нэмэлт хаалт/дугаарыг хасна", async ({ page }) => {
    const w = uniqueAreaWord();
    await seedArea(page.request, { name: `${w.cyr} /тунель/`, kind: "bus_stop", latitude: 47.92, longitude: 106.83 });
    await seedArea(page.request, { name: `${w.cyr}-1`, kind: "bus_stop", latitude: 47.88, longitude: 107.05 });
    await seedArea(page.request, {
      name: w.cyr,
      kind: "curated",
      label: `${w.cyr} хороолол`,
      latitude: 47.925,
      longitude: 106.94,
    });
    await page.goto("/chat");
    await send(page, `${w.cyr}д байна`);
    await expect(lastBot(page)).toContainText(`${w.cyr} хороолол орчмоос хайя`);
    await expect(page.getByTestId("location-choices")).toHaveCount(0);
  });

  test("нэг газрын латин, кирилл нэрээс кирилийг харуулна", async ({ page }) => {
    const w = uniqueAreaWord();
    const p = areaPoint();
    await seedArea(page.request, { name: `${w.lat} zakh`, kind: "marketplace", ...p });
    await seedArea(page.request, { name: `${w.cyr} зах`, kind: "marketplace", ...p });
    await page.goto("/chat");
    await send(page, `${w.lat} zah deer bn`);
    await expect(lastBot(page)).toContainText(`${w.cyr} зах орчмоос хайя`);
  });

  test("дүүргийн нэр бичвэл хэт том гэж хэлээд нарийн газар асууна", async ({ page }) => {
    await page.goto("/chat");
    await send(page, "Баянзүрхэд байна");
    await expect(lastBot(page)).toContainText("дүүрэг том");
    await expect(lastBot(page).getByTestId("location-ask")).toBeVisible();
  });
});

test('"97-р хороолол" олдохгүй бол "Хороо" гэх мэт ерөнхий нэртэй газар руу андуурахгүй', async ({ page }) => {
  await seedArea(page.request, { name: "Хороо", kind: "bus_stop", ...areaPoint() });
  await signUp(page.request, "Хороо");
  await page.goto("/chat");
  await send(page, "97-р хороололд байна");
  await expect(lastBot(page)).toContainText("олсонгүй");
  await expect(lastBot(page).getByTestId("location-ask")).toBeVisible();
});

test.describe("хөдөлж буй хэрэглэгч", () => {
  test("chat-ын түүх 24 цагийн дотор хадгалагдаж, 24 цагийн дараа устана", async ({ page }) => {
    const { area } = await seedAreaWithCafe(page);
    await signUp(page.request, "Хугацаа");
    await page.goto("/chat");
    await send(page, `${area}д байна`);
    await expect(lastBot(page)).toContainText("орчмоос хайя");

    const age = (hours: number) =>
      page.evaluate((h) => {
        for (const k of Object.keys(localStorage)) {
          if (!/^chat:[^:]+$/.test(k)) continue;
          const v = JSON.parse(localStorage.getItem(k)!);
          v.savedAt = Date.now() - h * 3600_000;
          localStorage.setItem(k, JSON.stringify(v));
        }
      }, hours);
    await age(23);
    await page.reload();
    await expect(page.getByTestId("user-msg")).toHaveCount(1);
    // Зүгээр нээх нь хугацааг сунгахгүй (сүүлийн мессежээс тоолно).
    const savedAge = await page.evaluate(() => {
      const k = Object.keys(localStorage).find((x) => /^chat:[^:]+$/.test(x))!;
      return (Date.now() - JSON.parse(localStorage.getItem(k)!).savedAt) / 3600_000;
    });
    expect(savedAge).toBeGreaterThan(22.9);
    // Tab хаагаад нээхэд бичсэн байршил ч үлдэнэ.
    const page2 = await page.context().newPage();
    await page2.goto("/chat");
    await expect(page2.getByTestId("location-chip")).toHaveAttribute("data-source", "chat");
    await page2.close();
    await age(25);
    await page.reload();
    await expect(page.getByTestId("user-msg")).toHaveCount(0);
  });

  test("бичсэн байршлыг 2 цагийн дараа дахин лавлана", async ({ page }) => {
    const { area } = await seedAreaWithCafe(page);
    await signUp(page.request, "Лавлах");
    await page.goto("/chat");
    await send(page, `${area}д байна`);
    await expect(lastBot(page)).toContainText("орчмоос хайя");
    await page.evaluate(() => {
      const l = JSON.parse(localStorage.getItem("loc")!);
      l.at = Date.now() - 3 * 3600_000;
      localStorage.setItem("loc", JSON.stringify(l));
    });
    await page.reload();
    await expect(lastBot(page)).toContainText(`Та одоо ч ${area} орчим байна уу?`);
    await lastBot(page).getByTestId("location-confirm").getByRole("button", { name: "Тийм" }).click();
    await expect(lastBot(page)).toContainText("Юу хайж байна?");
  });

  test("GPS 1 км-ээс их хөдөлбөл байршил өөрчлөгдсөнийг асууна", async ({ page, context }) => {
    const w = uniqueAreaWord();
    const p = areaPoint();
    await seedArea(page.request, { name: `${w.cyr} хороолол`, kind: "neighbourhood", ...p });
    await context.grantPermissions(["geolocation"]);
    await context.setGeolocation(p);
    await signUp(page.request, "Хөдлөх");
    await page.goto("/chat");
    // Нарийн GPS бол нээхэд асуухгүй (2026-12-21); ярилцаж эхэлсний дараа хөдөлбөл асууна.
    await expect(page.getByTestId("location-chip")).toHaveAttribute("data-source", "gps");
    await send(page, "Ойрхон кофе");
    await expect(lastBot(page)).not.toContainText("Бичиж байна");

    await context.setGeolocation({ latitude: p.latitude + 0.05, longitude: p.longitude });
    await page.getByRole("button", { name: "📍 Миний ойролцоо" }).click();
    await expect(lastBot(page)).toContainText("Байршил өөрчлөгдсөн бололтой");
    await expect(lastBot(page).getByTestId("location-confirm")).toBeVisible();
  });

  test("санал болгосон газрууд дээр аль байршлаас, хэдэн цагт хайсныг бичнэ", async ({ page }) => {
    const { area, cafe } = await seedAreaWithCafe(page);
    await signUp(page.request, "Тэмдэг");
    await page.goto("/chat");
    await send(page, `${area}д кофе`);
    await expect(lastBot(page).getByTestId("place-card").filter({ hasText: cafe })).toHaveCount(1);
    await expect(lastBot(page).getByTestId("places-stamp")).toContainText(`${area} орчмоос ·`);
  });
});

test.describe("chat-ын жишээ, санал", () => {
  test("бичихэд санал солигдож (кирилл, латин), арилгахад анхны жишээ буцаж, дарахад нэг удаа илгээнэ", async ({
    page,
  }) => {
    await signUp(page.request, "Санал");
    await page.goto("/chat");
    await expect(page.getByTestId("suggestion")).toHaveCount(6);

    const input = page.getByTestId("chat-input");
    await input.fill("benz");
    const bar = page.getByTestId("chat-suggestions");
    await expect(bar).toContainText("Ойрхон шатахуун");
    await input.fill("хоо");
    await expect(bar).toContainText("хоол");
    await input.fill("sans");
    await expect(bar).toContainText("Сансар");
    await input.fill("");
    await expect(bar).toHaveCount(0);
    await expect(page.getByTestId("suggestion")).toHaveCount(6);

    await input.fill("benz");
    await bar.getByTestId("suggestion").filter({ hasText: "Ойрхон шатахуун" }).first().click();
    await expect(page.getByTestId("user-msg")).toHaveText(["Ойрхон шатахуун"]);
    // Хариултын дараа ангилалд тохирсон дараагийн алхам
    await expect(page.getByTestId("chat-suggestions")).toContainText("Үнэлгээ сайтай шатахуун");
    await expect(page.getByTestId("chat-suggestions")).toContainText("Байршил буруу байна");
  });
});

test('chat-ын үргэлжлэл: "X-д гарч байгаа юу" байршил биш, хуучин асуултаар хариулахгүй', async ({ page, context }) => {
  const w = uniqueAreaWord();
  const point = areaPoint();
  await seedArea(page.request, { name: w.cyr, kind: "neighbourhood", ...point });
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation(areaPoint());
  await signUp(page.request, "Үргэлжлэл");
  await page.goto("/chat");
  await send(page, "Ойрхон фитнесс");
  await send(page, "bi avengers uzmeer baina");
  await send(page, `tgd ${w.lat}-d garj baigaa yumu`);
  await expect(lastBot(page)).not.toContainText("орчмоос хайя");
  // Дунд нь өөр яриа орсон бол байршил хэлэхэд хуучин "фитнесс" асуултаар хариулахгүй, юу хайхыг асууна.
  await send(page, `${w.cyr} хороололд байна`);
  await expect(lastBot(page)).toContainText("Юу хайж байна?");
});

test("байршлаа засахад өмнөх хайлтыг (24 цагийн эмийн сан) шинэ байршлаас дахин хийнэ", async ({ page, context }) => {
  const w = uniqueAreaWord();
  const point = areaPoint();
  const n = Date.now();
  await seedArea(page.request, { name: `${w.cyr} зах`, kind: "marketplace", ...point });
  const ph = `E2E Шөнийн эм ${n}`;
  await page.request.post("/api/dev/places", {
    data: {
      sourceId: `ph-${n}`,
      name: ph,
      category: "pharmacy",
      openingHours: "24/7",
      lat: point.latitude + 0.002,
      lng: point.longitude,
    },
  });
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation(areaPoint());
  await signUp(page.request, "Дахин");
  await page.goto("/chat");
  await send(page, "24n tsagiin emiin san");
  await expect(lastBot(page)).toContainText("24 цаг");
  await send(page, `Би ${w.cyr} орчим байна`);
  await expect(lastBot(page)).toContainText(`${w.cyr} зах орчмоос хайя. `);
  await expect(lastBot(page)).not.toContainText("Юу хайж байна");
  await expect(lastBot(page).getByTestId("place-card").first()).toContainText(ph);
  // Дахин байршлаа хэлэхэд ч (өмнөх нь байршлын мэдэгдэл) сүүлийн хайлтаа санана.
  await send(page, `Би ${w.cyr} зах орчим байна`);
  await expect(lastBot(page)).not.toContainText("Юу хайж байна");
  await expect(lastBot(page).getByTestId("place-card").first()).toContainText(ph); // Ангилалгүй "Шөнө ажилладаг газар" ч мөн адил.
  await send(page, "Шөнө ажилладаг газар");
  await send(page, `Би ${w.cyr} зах орчим байна`);
  await expect(lastBot(page)).not.toContainText("Юу хайж байна");
  await expect(lastBot(page).getByTestId("place-card").first()).toContainText(ph);
});

test('"ойр хавьд байгаа зоогийн газрууд" нь хайлт: "Зоогийн газрууд" нэртэй газрыг байршил гэж андуурахгүй', async ({
  page,
  context,
}) => {
  const point = areaPoint();
  const n = Date.now();
  // Нэр нь ерөнхий үг л газар (Overture-д бий) байршлын тэмдэг болохгүй (INCIDENTS 2026-12-20).
  await seedPlace(page.request, {
    name: "Зоогийн газрууд",
    category: "food",
    latitude: point.latitude + 0.0005,
    longitude: point.longitude,
  });
  const food = `E2E Зоог ${n}`;
  await seedPlace(page.request, {
    name: food,
    category: "food",
    latitude: point.latitude + 0.001,
    longitude: point.longitude,
  });
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation(point);
  await signUp(page.request, "Зоог");
  await page.goto("/chat");
  await send(page, "oir havid baigaa zoogiin gazruudiig garga");
  await expect(lastBot(page)).not.toContainText("орчмоос хайя");
  await expect(lastBot(page).getByTestId("place-card").first()).toBeVisible();
  await expect(lastBot(page).getByTestId("place-card").filter({ hasText: food })).toHaveCount(1);
});
