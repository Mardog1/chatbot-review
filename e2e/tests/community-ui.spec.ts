import { expect, test } from "@playwright/test";
import { randomUbPoint, seedPlace } from "./helpers";

test('Community: ангилал, "Газрууд" tab сонгоод газар руу ороод буцахад сонголт хэвээр үлдэнэ', async ({
  page,
  context,
}) => {
  const point = randomUbPoint();
  const name = `E2E Буцах Эмийн сан ${Date.now()}`;
  await seedPlace(page.request, { name, category: "pharmacy", ...point });
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation(point);

  await page.goto("/");
  await page.getByRole("button", { name: "Эмийн сан" }).click();
  await expect(page.getByRole("tab", { name: "Газрууд" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByTestId("place-card").first()).toContainText(name);
  await page.getByTestId("place-card").first().getByRole("link").first().click();
  await expect(page.getByRole("heading", { name })).toBeVisible();

  // Browser-ын буцах товч
  await page.goBack();
  await expect(page.getByRole("tab", { name: "Газрууд" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("button", { name: "Эмийн сан" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("place-card").first()).toContainText(name);

  // Хуудасны "Community" буцах холбоос
  await page.getByTestId("place-card").first().getByRole("link").first().click();
  await page.getByTestId("back-link").click();
  await expect(page.getByRole("tab", { name: "Газрууд" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("button", { name: "Эмийн сан" })).toHaveAttribute("aria-pressed", "true");
});
