import { expect, test } from "@playwright/test";
import { readOtp, uniqueEmail } from "./helpers";

test("бүртгүүлэх → email код → нүүр хуудас → reload → гарах → нэвтрэх", async ({ page, request }) => {
  const email = uniqueEmail("ui");

  await page.goto("/");
  await expect(page).toHaveURL(/\/login$/);
  await page.getByRole("link", { name: "Бүртгүүлэх" }).click();

  await page.getByLabel("Нэр (заавал биш)").fill("Болд");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Нууц үг (8+ тэмдэгт)").fill("supersecret1");
  await page.getByRole("button", { name: "Код авах" }).click();
  await expect(page).toHaveURL(/\/verify\?email=/);

  const code = await readOtp(request, email);
  // Буруу код
  await page.getByLabel("Баталгаажуулах код").fill(code === "000000" ? "111111" : "000000");
  await page.getByRole("button", { name: "Баталгаажуулах" }).click();
  await expect(page.locator("p[role=alert]")).toContainText("Код буруу");

  await page.getByLabel("Баталгаажуулах код").fill(code);
  await page.getByRole("button", { name: "Баталгаажуулах" }).click();
  await expect(page.getByTestId("greeting")).toHaveText("Сайн уу, Болд!");

  // Refresh cookie-оор session сэргэнэ
  await page.reload();
  await expect(page.getByTestId("greeting")).toHaveText("Сайн уу, Болд!");

  await page.getByRole("button", { name: "Гарах" }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.reload();
  await expect(page).toHaveURL(/\/login$/);

  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Нууц үг").fill("wrongpassword");
  await page.getByRole("button", { name: "Нэвтрэх" }).click();
  await expect(page.locator("p[role=alert]")).toContainText("буруу");

  await page.getByLabel("Нууц үг").fill("supersecret1");
  await page.getByRole("button", { name: "Нэвтрэх" }).click();
  await expect(page.getByTestId("greeting")).toBeVisible();
});

test("баталгаажаагүй хэрэглэгч нэвтрэхэд код оруулах хуудас руу шилжинэ", async ({ page, request }) => {
  const email = uniqueEmail("unverified");
  const res = await request.post("/api/auth/register", { data: { email, password: "supersecret1" } });
  expect(res.status()).toBe(201);

  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Нууц үг").fill("supersecret1");
  await page.getByRole("button", { name: "Нэвтрэх" }).click();
  await expect(page).toHaveURL(/\/verify\?email=/);
});
