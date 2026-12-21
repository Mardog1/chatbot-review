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
  // Review бичсэний дараа хоосон од биш, өөрийн review + "Засах" (эзэмшигч 2026-12-21: дахин шинээр бичүүлэхгүй).
  const mine = page.getByTestId("my-review");
  await expect(mine).toContainText("Баярлалаа");
  await expect(mine).toContainText("Тоног төхөөрөмж сайн");
  await expect(form).toHaveCount(0);
  // Өөрийн review жагсаалтад давхар гарахгүй.
  await expect(page.getByTestId("review")).toHaveCount(0);

  await page.reload();
  await expect(page.getByTestId("my-review")).toContainText("Таны review");
  await page.getByTestId("review-edit").click();
  await expect(form.getByLabel("Сэтгэгдэл (заавал биш)")).toHaveValue("Тоног төхөөрөмж сайн");
  await expect(form.getByRole("radio", { name: "4 од" })).toHaveAttribute("aria-checked", "true");
  await form.getByRole("radio", { name: "2 од" }).click();
  await form.getByLabel("Сэтгэгдэл (заавал биш)").fill("Дараалал их болсон");
  await form.getByRole("button", { name: "Хадгалах" }).click();
  await expect(page.getByTestId("my-review")).toContainText("шинэчлэгдлээ");
  await expect(page.getByTestId("my-review")).toContainText("Дараалал их болсон");
  await expect(page.getByTestId("review")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Review (1)" })).toBeVisible();

  // Нэргүй болгож засвал зөвшөөрлийг дахин тэмдэглэнэ.
  await page.getByTestId("review-edit").click();
  await form.getByText("Нэргүйгээр нийтлэх").click();
  await expect(form.getByLabel("Ойлголоо, зөвшөөрч байна")).not.toBeChecked();
  await expect(form.getByRole("button", { name: "Хадгалах" })).toBeDisabled();
});
