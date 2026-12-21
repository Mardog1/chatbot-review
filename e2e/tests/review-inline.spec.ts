import { expect, test } from "@playwright/test";
import { randomUbPoint, seedPlace, signUp } from "./helpers";

// Эзэмшигч 2026-12-21: "Review үлдээх" товч дарж байж бичих нь UX-ийн хувьд муу → хуудсан дээр шууд од дарж бичнэ.
test("газрын хуудас: товчгүйгээр шууд од дарж review бичнэ; нэвтрээгүй бол нэвтрэх рүү", async ({ page }) => {
  const p = randomUbPoint();
  const name = `E2E Шууд review ${Date.now()}`;
  const id = await seedPlace(page.request, { name, category: "gym", ...p });

  await page.goto(`/places/${id}`);
  const form = page.getByTestId("review-inline");
  await expect(form).toContainText("Од дарж үнэлээрэй");
  await expect(page.getByRole("button", { name: "Review үлдээх" })).toHaveCount(0);
  await form.getByRole("radio", { name: "4 од" }).click();
  await expect(page).toHaveURL(/\/login\?next=/);

  await signUp(page.request, "Шууд");
  await page.goto(`/places/${id}`);
  await expect(form.getByLabel("Сэтгэгдэл (заавал биш)")).toHaveCount(0);
  await form.getByRole("radio", { name: "4 од" }).click();
  await form.getByLabel("Сэтгэгдэл (заавал биш)").fill("Тоног төхөөрөмж сайн");
  await expect(form.getByRole("button", { name: "Нийтлэх" })).toBeDisabled();
  await form.getByLabel("Ойлголоо, зөвшөөрч байна").check();
  await form.getByRole("button", { name: "Нийтлэх" }).click();
  await expect(form).toContainText("Баярлалаа");
  await expect(page.getByTestId("review").filter({ hasText: "Тоног төхөөрөмж сайн" })).toHaveCount(1);
  await expect(form.getByLabel("Сэтгэгдэл (заавал биш)")).toHaveCount(0);
});
