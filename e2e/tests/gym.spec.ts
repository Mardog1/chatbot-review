import { expect, test, type Page } from "@playwright/test";
import { randomUbPoint, seedPlace, signUp } from "./helpers";

const lastBot = (page: Page) => page.getByTestId("bot-msg").last();
async function send(page: Page, text: string) {
  await page.getByTestId("chat-input").fill(text);
  await page.getByRole("button", { name: "Илгээх" }).click();
}

test("фитнесс, спорт заал: chat бэлэн дүрмээр ойрын gym-ийг олно, нүүр хуудсанд ангилал харагдана", async ({ page, context }) => {
  const point = randomUbPoint();
  const gym = `E2E Фитнесс ${Date.now()}`;
  await seedPlace(page.request, { name: gym, category: "gym", latitude: point.latitude + 0.001, longitude: point.longitude });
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
  await expect(page.getByText("Фитнесс", { exact: true }).first()).toBeVisible();
});

test("баар, эмнэлэг, авто, банк, үйлчилгээ: chat бэлэн дүрмээр олно, \"бараа\" гэдэг баар болохгүй", async ({ page, context }) => {
  const point = randomUbPoint();
  const n = Date.now();
  const cases = [
    { category: "bar", name: `E2E Паб ${n}`, q: "Ойрхон баар" },
    { category: "health", name: `E2E Шүдний ${n}`, q: "shudnii emneleg haana bna" },
    { category: "auto", name: `E2E Угаалга ${n}`, q: "Машин угаалга" },
    { category: "bank", name: `E2E Банк ${n}`, q: "ATM хаана байна" },
    { category: "service", name: `E2E Хими ${n}`, q: "uschin haana bna" },
  ];
  for (const c of cases) await seedPlace(page.request, { name: c.name, category: c.category, latitude: point.latitude + 0.001, longitude: point.longitude });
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
