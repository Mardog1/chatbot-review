import { expect, test } from "@playwright/test";
import { randomUbPoint, seedPlace, signUp } from "./helpers";

// Эзэмшигч 2026-12-21: "bi tsus aldaad baina haana" бичихэд "Үдийн хоол", "Хими цэвэрлэгээ" гарч байсан.
test('санал: бичсэн утгаар гарна, "хаана" мэт ерөнхий үгэнд хамаагүй санал гаргахгүй; яаралтай бол 103', async ({
  page,
  context,
}) => {
  const p = randomUbPoint();
  const hospital = `E2E Нэгдсэн эмнэлэг ${Date.now()}`;
  await seedPlace(page.request, { name: hospital, category: "health", ...p });
  // Яаралтай үед шүд, гоо сайхны "эмнэлэг" гарахгүй
  const dentist = `E2E Шүдний эмнэлэг ${Date.now()}`;
  const beauty = `E2E Beauty Clinic эмнэлэг ${Date.now()}`;
  await seedPlace(page.request, { name: dentist, category: "health", ...p });
  await seedPlace(page.request, { name: beauty, category: "health", ...p });
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({ ...p, accuracy: 20 });
  await signUp(page.request, "Яаралтай");
  await page.goto("/chat");

  const input = page.getByTestId("chat-input");
  await input.fill("haana");
  await expect(page.getByTestId("suggestion").filter({ hasText: "Үдийн хоол" })).toHaveCount(0);
  await expect(page.getByTestId("suggestion").filter({ hasText: "Хими" })).toHaveCount(0);

  await input.fill("bi tsus aldaad baina haana");
  await expect(page.getByTestId("suggestion").filter({ hasText: "🚑 103 руу залгах" })).toHaveCount(1);
  await expect(page.getByTestId("suggestion").filter({ hasText: "Яаралтай эмнэлэг" })).toHaveCount(1);

  await page.getByRole("button", { name: "Илгээх" }).click();
  const bot = page.getByTestId("bot-msg").last();
  await expect(bot).toContainText("103 руу шууд залгаарай");
  await expect(bot.getByTestId("emergency-call")).toHaveAttribute("href", "tel:103");
  await expect(bot).toContainText("Ойрхон томоохон эмнэлэг");
  await expect(bot.getByTestId("place-card").filter({ hasText: hospital })).toHaveCount(1);
  await expect(bot.getByTestId("place-card").filter({ hasText: dentist })).toHaveCount(0);
  await expect(bot.getByTestId("place-card").filter({ hasText: beauty })).toHaveCount(0);
  // Хариултын дараах санал: хоол, гоо сайхны бараа биш, яаралтай тусламжийн товчнууд
  await expect(page.getByTestId("suggestion").filter({ hasText: "103 руу залгах" })).toHaveCount(1);
  await expect(page.getByTestId("suggestion").filter({ hasText: "Гоо сайхны бараа" })).toHaveCount(0);
});

test("цусны шинжилгээ бол яаралтай гэж үзэхгүй", async ({ request }) => {
  const { token } = await signUp(request, "Шинжилгээ");
  const res = await request.post("/api/chat", {
    headers: { authorization: `Bearer ${token}` },
    data: {
      messages: [{ role: "user", content: "цусны шинжилгээ өгөх эмнэлэг" }],
      location: { lat: 47.9186, lng: 106.9177 },
    },
  });
  expect(await res.text()).not.toContain('"emergency"');
});

// PC дээрх шалгалт (2026-12-21): олон хувилгаант үг танигдахгүй, "яаралтай" дангаараа буруу таарч байсан.
const MEDICAL = [
  "цус алдаж байна",
  "хордчихлоо",
  "ухаан алдчихлаа",
  "хүн ухаан алдаад уначихлаа",
  "амьсгалж чадахгүй байна",
  "машин мөргөчихлөө",
  "гар хугарчихлаа",
  "хөлөө хугалчихлаа",
  "цээж хатгаад байна",
  "татаж унаад байна",
  "103",
  "түргэн дуудах",
  "turgen duudah",
  "цусны даралт ихэссэн ухаан алдах гээд байна",
  "аав минь унаад босохгүй байна",
  "хүүхэд халуураад татаад байна",
  "хүүхэд юм залгичихлаа",
  "амьсгаа авч чадахгүй байна",
  "цус тогтохгүй байна",
  "эм хэтрүүлээд уучихлаа",
  "цахилгаанд цохиулчихлаа",
  "нохойд хазуулчихлаа",
  "төрөх гээд байна",
  "huuhed amisgalahgui bna",
  "tolgoigoo hagalchihlaa",
  "хүн живж байна",
  "аав тархинд цус харвачихлаа",
  "нуруу руу хутгалуулчихлаа",
  "угаартчихлаа",
  "гар тасарчихлаа",
  "hun uhchihluu tuslaarai",
  "manai huuhed usand unachihlaa",
  "эмээ амьсгалахаа больчихлоо",
];
const FIRE = ["гал гарчихлаа", "гэр шатаж байна", "манай байр шатаад байна"];
const CRISIS = [
  "би амиа хорлохыг хүсэж байна",
  "үхмээр байна",
  "өөрийгөө алмаар байна",
  "амьдрахаас залхаж байна",
  "үхсэн нь дээр",
];
const NO = [
  "гэмтлийн эмнэлэг хаана",
  "утас засвар яаралтай",
  "яаралтай мөнгө солих",
  "103-р сургууль хаана",
  "осолгүй жолоодлогын курс",
  "амьсгалын дасгал",
  "цусны даралт хэмжих",
  "гар утас хугарсан засвар",
  "хордлого тайлах цай",
  "гал тогоо",
  "живх хаанаас авах",
  "интернэт тасарчихлаа",
  "хоол шатаад байна",
];
test("яаралтай тусламж: олон хувилгаант үгийг танина, төрлөөр нь (түргэн, гал, сэтгэл зүй) ялгана, хамаагүйд гаргахгүй", async ({
  request,
}) => {
  const { token } = await signUp(request, "Хүснэгт");
  const reason = async (content: string) => {
    const text = await (
      await request.post("/api/chat", {
        headers: { authorization: `Bearer ${token}` },
        data: { messages: [{ role: "user", content }], location: { lat: 47.9186, lng: 106.9177 } },
      })
    ).text();
    return /"reason":"(emergency[a-z_]*)"/.exec(text)?.[1] ?? null;
  };
  for (const t of MEDICAL) expect(await reason(t), t).toBe("emergency");
  for (const t of FIRE) expect(await reason(t), t).toBe("emergency_fire");
  for (const t of CRISIS) expect(await reason(t), t).toBe("emergency_crisis");
  for (const t of NO) expect(await reason(t), t).toBe(null);
});

test("сэтгэл зүйн хямрал: газрын жагсаалт биш, 1800-2000 ба 103; 103 товч chat дээр үргэлж харагдана", async ({
  page,
}) => {
  await signUp(page.request, "Хямрал");
  await page.goto("/chat");
  await expect(page.getByTestId("call-103")).toHaveAttribute("href", "tel:103");
  await page.getByTestId("chat-input").fill("би амиа хорлохыг хүсэж байна");
  await expect(page.getByTestId("suggestion").filter({ hasText: "1800-2000 руу залгах" })).toHaveCount(1);
  await page.getByRole("button", { name: "Илгээх" }).click();
  const bot = page.getByTestId("bot-msg").last();
  await expect(bot).toContainText("ганцаараа биш");
  await expect(bot.getByTestId("emergency-call").first()).toHaveAttribute("href", "tel:18002000");
  await expect(bot.getByTestId("emergency-call").nth(1)).toHaveAttribute("href", "tel:103");
  await expect(bot.getByTestId("place-card")).toHaveCount(0);
  // Хадгалсан chat-ын гарчигт хямралын текстийг давтахгүй
  await page.getByTestId("new-chat").click();
  await page.getByTestId("new-chat-keep").click();
  await page.getByTestId("chat-history-open").click();
  const item = page.getByTestId("chat-history-drawer").getByTestId("chat-history-item").first();
  await expect(item).toContainText("Яаралтай тусламж");
  await expect(item).not.toContainText("амиа");
});

// Үгийн жагсаалтад таараагүй мессежийг AI давхар шалгана. E2E-д Claude байхгүй тул E2E_SEED-ийн тэмдэгт хувилбараар урсгалыг шалгана.
test("AI давхар шалгалт: жагсаалтад үгүй ч AI яаралтай гэвэл 103 / хямралын хариу, gate хаахгүй", async ({
  request,
}) => {
  const { token } = await signUp(request, "Триаж");
  const chat = async (content: string) =>
    (
      await request.post("/api/chat", {
        headers: { authorization: `Bearer ${token}` },
        data: { messages: [{ role: "user", content }], location: { lat: 47.9186, lng: 106.9177 } },
      })
    ).text();
  const med = await chat("энэ жагсаалтад байхгүй өгүүлбэр [[triage:medical]]");
  expect(med).toContain('"reason":"emergency"');
  expect(med).toContain('"number":"103"');
  const crisis = await chat("[[triage:crisis]]");
  expect(crisis).toContain('"reason":"emergency_crisis"');
  expect(crisis).toContain('"number":"1800-2000"');
  expect(crisis).not.toContain('"t":"places"');
  expect(await chat("ойрхон кофе шоп")).not.toContain("emergency");
});
