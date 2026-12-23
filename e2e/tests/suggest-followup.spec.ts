import { expect, test } from "@playwright/test";
import { randomUbPoint, seedPlace, signUp } from "./helpers";

// Эзэмшигч 2026-12-23: "Үнэлгээ сайтай хоолны газар" асуугаад хариу авсны дараа ч эхний санал нь мөн л тэр асуулт,
// дараа нь хамаагүй "Хуурай арьсанд ямар тос" гарч байсан. Санал яриан дээр тулгуурлах ёстой.
test("хариултын дараах санал: асуусан асуултаа давтахгүй, ижил сэдвийн дараагийн алхам гаргана", async ({
  page,
  context,
}) => {
  const p = randomUbPoint();
  const food = `E2E Санал хоол ${Date.now()}`;
  await seedPlace(page.request, { name: food, category: "food", ...p });
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({ ...p, accuracy: 20 });
  await signUp(page.request, "Санал");
  await page.goto("/chat");

  const chips = page.getByTestId("suggestion");
  await page.getByTestId("chat-input").fill("Үнэлгээ сайтай хоолны газар");
  await page.getByRole("button", { name: "Илгээх" }).click();
  const cards = page.getByTestId("place-card").filter({ hasText: food });
  await expect(cards).toHaveCount(1);
  // Харуулсан газрын аль нь ч review-гүй бол "үнэлгээ сайтай" гэж хэлэхгүй, шударгаар хэлнэ (эзэмшигч 2026-12-23).
  const answer = page.getByTestId("bot-msg").filter({ has: cards });
  const shown = answer.getByTestId("place-card");
  if ((await shown.count()) === (await shown.filter({ hasText: "Review алга" }).count()))
    await expect(answer).toContainText("Ойролцоо review-тэй хоолны газар одоогоор алга");

  await expect(chips.first()).toBeVisible();
  await expect(chips.filter({ hasText: "Үнэлгээ сайтай хоолны газар" })).toHaveCount(0);
  await expect(chips.filter({ hasText: "Хуурай арьсанд" })).toHaveCount(0);
  await expect(chips.filter({ hasText: "Хамгийн ойрхон хоолны газар" })).toHaveCount(1);

  // Дараагийн асуултын дараа өмнөх хоёр асуулт аль аль нь санал болж гарахгүй.
  await chips.filter({ hasText: "Хамгийн ойрхон хоолны газар" }).click();
  await expect(cards).toHaveCount(2);
  await expect(chips.first()).toBeVisible();
  await expect(chips.filter({ hasText: "Хамгийн ойрхон хоолны газар" })).toHaveCount(0);
  await expect(chips.filter({ hasText: "Үнэлгээ сайтай хоолны газар" })).toHaveCount(0);
});
