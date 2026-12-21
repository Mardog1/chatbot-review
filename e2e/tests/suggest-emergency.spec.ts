import { expect, test } from "@playwright/test";
import { randomUbPoint, seedPlace, signUp } from "./helpers";

// Эзэмшигч 2026-12-21: "bi tsus aldaad baina haana" бичихэд "Үдийн хоол", "Хими цэвэрлэгээ" гарч байсан.
test("санал: бичсэн утгаар гарна, \"хаана\" мэт ерөнхий үгэнд хамаагүй санал гаргахгүй; яаралтай бол 103", async ({ page, context }) => {
  const p = randomUbPoint();
  const hospital = `E2E Эмнэлэг ${Date.now()}`;
  await seedPlace(page.request, { name: hospital, category: "health", ...p });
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
  await expect(page.getByTestId("suggestion").filter({ hasText: "Хамгийн ойрхон эмнэлэг" })).toHaveCount(1);

  await page.getByRole("button", { name: "Илгээх" }).click();
  const bot = page.getByTestId("bot-msg").last();
  await expect(bot).toContainText("103 руу шууд залгаарай");
  await expect(bot.getByTestId("emergency-call")).toHaveAttribute("href", "tel:103");
  await expect(bot.getByTestId("place-card").filter({ hasText: hospital })).toHaveCount(1);
});

test("цусны шинжилгээ бол яаралтай гэж үзэхгүй", async ({ request }) => {
  const { token } = await signUp(request, "Шинжилгээ");
  const res = await request.post("/api/chat", {
    headers: { authorization: `Bearer ${token}` },
    data: { messages: [{ role: "user", content: "цусны шинжилгээ өгөх эмнэлэг" }], location: { lat: 47.9186, lng: 106.9177 } },
  });
  expect(await res.text()).not.toContain('"emergency"');
});
