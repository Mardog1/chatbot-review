import { expect, test } from "@playwright/test";
import { readOtp, uniqueEmail } from "./helpers";

test("бүртгүүлэх (нууц үг 2 удаа, харуулах) → email код → нүүр → reload → гарах → нэвтрэх", async ({
  page,
  request,
}) => {
  const email = uniqueEmail("ui");

  // Нүүр хуудас (community) нэвтрэхгүйгээр нээгдэнэ
  await page.goto("/");
  await expect(page).toHaveURL(/\/$/);
  await page.getByRole("link", { name: "Бүртгүүлэх" }).click();
  await expect(page).toHaveURL(/\/register$/);

  await page.getByLabel("Нэр (заавал биш)").fill("Болд");
  await page.getByLabel("Email").fill(email);
  const pw = page.getByLabel("Нууц үг (8+ тэмдэгт)");
  await pw.fill("supersecret1");
  await page.getByLabel("Нууц үг давтах").fill("supersecret2");

  // Харуулах товч
  await expect(pw).toHaveAttribute("type", "password");
  await page.getByRole("button", { name: "Харуулах" }).first().click();
  await expect(pw).toHaveAttribute("type", "text");
  await page.getByRole("button", { name: "Нуух" }).click();
  await expect(pw).toHaveAttribute("type", "password");

  // Таарахгүй бол илгээхгүй
  await page.getByRole("button", { name: "Код авах" }).click();
  await expect(page.locator("p[role=alert]")).toContainText("таарахгүй");
  await expect(page).toHaveURL(/\/register$/);

  await page.getByLabel("Нууц үг давтах").fill("supersecret1");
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

  await page.getByRole("link", { name: "Профайл" }).first().click();
  await page.getByRole("button", { name: "Гарах" }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByTestId("greeting")).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("link", { name: "Нэвтрэх" })).toBeVisible();
  await expect(page.getByTestId("greeting")).toHaveCount(0);
  await page.getByRole("link", { name: "Нэвтрэх" }).click();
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

  // Нууц үгээ сая оруулсан тул дахин асуухгүй.
  await page.getByLabel("Баталгаажуулах код").fill(await readOtp(request, email));
  await page.getByRole("button", { name: "Баталгаажуулах" }).click();
  await expect(page.getByTestId("greeting")).toBeVisible();
});

test("өөр төхөөрөмж дээр код оруулахад нууц үгээ тэнд тохируулж дуусгана", async ({ page, request }) => {
  const email = uniqueEmail("other-device");
  await request.post("/api/auth/register", { data: { email, password: "supersecret1" } });

  await page.goto(`/verify?email=${encodeURIComponent(email)}`);
  await page.getByLabel("Баталгаажуулах код").fill(await readOtp(request, email));
  await page.getByRole("button", { name: "Баталгаажуулах" }).click();
  await expect(page.getByTestId("verify-password")).toBeVisible();
  await page.getByLabel("Нэр (заавал биш)").fill("Номин");
  await page.getByLabel("Нууц үг (8+ тэмдэгт)").fill("brandnew-pass1");
  await page.getByRole("button", { name: "Баталгаажуулах" }).click();
  await expect(page.getByTestId("greeting")).toHaveText("Сайн уу, Номин!");
});
