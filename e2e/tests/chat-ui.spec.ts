import { expect, test } from "@playwright/test";
import { randomUbPoint, seedPlace, signUp } from "./helpers";

const lastBot = (page: import("@playwright/test").Page) => page.getByTestId("bot-msg").last();

async function send(page: import("@playwright/test").Page, text: string) {
  await page.getByTestId("chat-input").fill(text);
  await page.getByRole("button", { name: "Илгээх" }).click();
}

test("chat нэвтрээгүй бол нэвтрэх хуудас руу шилжинэ", async ({ page }) => {
  await page.goto("/chat");
  await expect(page).toHaveURL(/\/login\?next=(%2F|\/)chat$/);
});

test("chat Gate: мэндчилгээ, хараал, утгагүй текстэд LLM-гүйгээр хариулна", async ({ page }) => {
  await signUp(page.request, "Сараа");
  await page.goto("/chat");
  await expect(page.getByRole("heading", { name: /^Сайн байна уу/ })).toBeVisible();

  await send(page, "Сайн уу");
  await expect(lastBot(page)).toHaveAttribute("data-source", "gate");
  await expect(lastBot(page)).toContainText("Сайн байна уу");

  await send(page, "novsh");
  await expect(lastBot(page)).toContainText("Хараалын үг");

  await send(page, "asdfgh");
  await expect(lastBot(page)).toContainText("ойлгосонгүй");
  await expect(page.getByTestId("user-msg")).toHaveCount(3);
});

test("chat: ойрхон шатахуун → санал → нэргүй review → community-д нэвтрэлгүй харагдана", async ({
  page,
  context,
  browser,
}) => {
  const point = randomUbPoint();
  const name = `E2E Шатахуун ${Date.now()}`;
  await seedPlace(page.request, { name, category: "fuel", ...point });
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation(point);

  await signUp(page.request, "Бат");
  await page.goto("/chat");
  await expect(page.getByTestId("location-chip")).toHaveAttribute("data-source", "gps");

  await send(page, "Ойрхон шатахуун хаана байна");
  await expect(lastBot(page)).toHaveAttribute("data-source", "rules");
  const card = page.getByTestId("place-card").first();
  await expect(card).toContainText(name);

  await card.getByRole("button", { name: "Review үлдээх" }).click();
  const dialog = page.getByRole("dialog", { name: "Review үлдээх" });
  await dialog.getByRole("radio", { name: "4 од" }).click();
  const body = `Дараалал багатай, үйлчилгээ хурдан ${Date.now()}`;
  await dialog.getByLabel("Сэтгэгдэл (заавал биш)").fill(body);
  await dialog.getByText("Нэргүйгээр нийтлэх").click();
  await expect(dialog.getByText('"Нэргүй хэрэглэгч" гэж гарна')).toBeVisible();
  // Зөвшөөрөлгүйгээр нийтлэх боломжгүй
  await expect(dialog.getByRole("button", { name: "Нийтлэх" })).toBeDisabled();
  await dialog.getByLabel("Ойлголоо, зөвшөөрч байна").check();
  await dialog.getByRole("button", { name: "Нийтлэх" }).click();
  await expect(page.getByRole("status")).toContainText("Review нийтлэгдлээ");

  // Нэвтрээгүй хэрэглэгч community-г үзнэ
  const guest = await browser.newContext();
  const g = await guest.newPage();
  await g.goto("/");
  await expect(g.getByRole("link", { name: "Нэвтрэх" })).toBeVisible();
  const review = g.getByTestId("review").filter({ hasText: body });
  await expect(review).toBeVisible();
  await expect(review.getByTestId("author")).toHaveText("Нэргүй хэрэглэгч");
  await expect(review).toContainText(name);

  // Upvote хийхэд нэвтрэх шаардлагатай
  await review.getByRole("button", { name: "Upvote" }).click();
  await expect(g).toHaveURL(/\/login\?next=%2F$/);
  await guest.close();

  // Газрын хуудсанд review харагдана
  await page.goto("/");
  await page.getByTestId("review").filter({ hasText: body }).getByRole("link", { name }).click();
  await expect(page.getByRole("heading", { name })).toBeVisible();
  // Өөрийн review жагсаалтад давхардахгүй, "Таны review" хэсэгт харагдана
  await expect(page.getByTestId("my-review")).toContainText(body);
  await expect(page.getByTestId("review").filter({ hasText: body })).toHaveCount(0);
});

test("community: нэвтэрсэн хэрэглэгч upvote хийж, буцаана", async ({ page }) => {
  const point = randomUbPoint();
  const name = `E2E Кофе ${Date.now()}`;
  const placeId = await seedPlace(page.request, { name, category: "cafe", ...point });
  const author = await signUp(page.request, "Номин");
  const body = `Латте нь гоё ${Date.now()}`;
  const res = await page.request.post("/api/reviews", {
    headers: { authorization: `Bearer ${author.token}` },
    data: { placeId, rating: 5, body, anonymous: false, consent: true },
  });
  expect(res.status()).toBe(201);

  await page.goto("/");
  await expect(page.getByTestId("greeting")).toHaveText("Сайн уу, Номин!");
  const review = page.getByTestId("review").filter({ hasText: body });
  await expect(review.getByTestId("author")).toHaveText("Номин");
  const up = review.getByRole("button", { name: "Upvote" });
  await up.click();
  await expect(up).toHaveAttribute("aria-pressed", "true");
  await expect(review.getByTestId("score")).toHaveText("1");
  await page.reload();
  await expect(page.getByTestId("review").filter({ hasText: body }).getByTestId("score")).toHaveText("1");
  await page.getByTestId("review").filter({ hasText: body }).getByRole("button", { name: "Upvote" }).click();
  await expect(page.getByTestId("review").filter({ hasText: body }).getByTestId("score")).toHaveText("0");

  // Ангиллаар газрын жагсаалт
  await page.getByRole("button", { name: "Кофе" }).click();
  await expect(page.getByRole("tab", { name: "Газрууд" })).toHaveAttribute("aria-selected", "true");
});

test("chat: шинэ хариу бичих талбарын ард нуугдахгүй (утасны дэлгэц)", async ({ page, context }) => {
  const point = randomUbPoint();
  for (let i = 0; i < 4; i++)
    await seedPlace(page.request, {
      name: `E2E Дэлгэц Кофе ${i} ${Date.now()}`,
      category: "cafe",
      latitude: point.latitude + 0.0005 * i,
      longitude: point.longitude,
    });
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation(point);
  await signUp(page.request, "Дэлгэц");
  await page.goto("/chat");
  for (const q of ["Ойрхон кофе шоп", "Ойрхон кофе шоп"]) {
    await send(page, q);
    await expect(lastBot(page).getByTestId("place-card").first()).toBeVisible();
  }
  const bar = page.getByTestId("chat-input");
  await expect
    .poll(async () => {
      const last = (await lastBot(page).boundingBox())!;
      const input = (await bar.boundingBox())!;
      const sugg = await page.getByTestId("chat-suggestions").boundingBox();
      const top = Math.min(input.y, sugg?.y ?? Infinity);
      return last.y + last.height <= top + 1;
    })
    .toBe(true);
});

test("харанхуй горим: товчоор асааж, дахин ачаалахад хадгалагдана", async ({ page }) => {
  await page.goto("/");
  const toggle = page.getByTestId("theme-toggle").filter({ visible: true });
  await toggle.click();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await page.reload();
  await expect(page.locator("html")).toHaveClass(/dark/);
  const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(bg).toBe("rgb(31, 34, 36)"); // саарал dark (b576565)
  await page.getByTestId("theme-toggle").filter({ visible: true }).click();
  await expect(page.locator("html")).not.toHaveClass(/dark/);
});

test('chat: дээш гүйлгэхэд "доош очих" товч гарч, дарахад хамгийн доош очно', async ({ page, context }) => {
  const point = randomUbPoint();
  for (let i = 0; i < 4; i++)
    await seedPlace(page.request, {
      name: `E2E Доош ${i} ${Date.now()}`,
      category: "cafe",
      latitude: point.latitude + 0.0005 * i,
      longitude: point.longitude,
    });
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation(point);
  await signUp(page.request, "Доош");
  await page.goto("/chat");
  for (let i = 0; i < 3; i++) {
    await send(page, "Ойрхон кофе шоп");
    await expect(lastBot(page).getByTestId("place-card").first()).toBeVisible();
  }
  await expect(page.getByTestId("scroll-bottom")).toHaveCount(0);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.getByTestId("scroll-bottom").click();
  await expect
    .poll(() =>
      page.evaluate(() => {
        const el = document.scrollingElement!;
        return el.scrollHeight - el.scrollTop - el.clientHeight;
      }),
    )
    .toBeLessThan(5);
  await expect(page.getByTestId("scroll-bottom")).toHaveCount(0);
});

test("харанхуй горим: ангиллын tile-ууд бараан, текст цайвар, нэр тасрахгүй", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => localStorage.setItem("theme", "dark"));
  await page.reload();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await page.getByTestId("more-categories").click();
  const tiles = page.getByTestId("category-tiles").locator("button.cat-tile");
  await expect(tiles).toHaveCount(16);
  const info = await tiles.evaluateAll((els) =>
    els.map((el) => {
      const cs = getComputedStyle(el);
      const lum = (c: string) => {
        const [r, g, b] = (c.match(/[\d.]+/g) ?? []).map(Number);
        return (0.2126 * r! + 0.7152 * g! + 0.0722 * b!) / 255;
      };
      const label = el.querySelector("span:last-child") as HTMLElement;
      return {
        text: label.textContent,
        bg: lum(cs.backgroundColor),
        fg: lum(cs.color),
        cut: label.scrollWidth > label.clientWidth + 1 || label.scrollHeight > label.clientHeight + 1,
        image: cs.backgroundImage,
      };
    }),
  );
  for (const t of info) {
    expect(t.bg, t.text!).toBeLessThan(0.25);
    expect(t.fg, t.text!).toBeGreaterThan(0.8);
    expect(t.image, t.text!).toBe("none");
    expect(t.cut, t.text!).toBe(false);
  }
});

test('шинэ chat: устгах уу хадгалах уу гэж асууж, хадгалсныг "Өмнөх chat"-аас буцааж нээнэ, устгана', async ({
  page,
  context,
}) => {
  const point = randomUbPoint();
  await seedPlace(page.request, { name: `E2E Түүх кофе ${Date.now()}`, category: "cafe", ...point });
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation(point);
  await signUp(page.request, "Шинэ");
  await page.goto("/chat");

  await send(page, "Ойрхон кофе шоп");
  await expect(lastBot(page).getByTestId("place-card").first()).toBeVisible();
  await page.getByTestId("new-chat").click();
  await expect(page.getByTestId("new-chat-dialog")).toBeVisible();
  await page.getByTestId("new-chat-keep").click();
  await expect(page.getByTestId("user-msg")).toHaveCount(0);

  // Хоёр дахь chat-ыг устгаад шинээр эхлүүлбэл жагсаалтад нэмэгдэхгүй.
  await send(page, "Ойрхон шатахуун");
  await expect(page.getByTestId("user-msg")).toHaveCount(1);
  await page.getByTestId("new-chat").click();
  await page.getByTestId("new-chat-delete").click();
  await expect(page.getByTestId("user-msg")).toHaveCount(0);

  // Дахин ачаалсан ч хадгалсан chat үлдэнэ; нээхэд мессежүүд нь сэргэнэ.
  await page.reload();
  await page.getByTestId("chat-history-open").click();
  const drawer = page.getByTestId("chat-history-drawer");
  await expect(drawer.getByTestId("chat-history-item")).toHaveCount(1);
  await expect(drawer.getByTestId("chat-history-item")).toContainText("Ойрхон кофе шоп");
  await drawer.getByTestId("chat-history-item").getByRole("button").first().click();
  await expect(page.getByTestId("user-msg")).toHaveText(["Ойрхон кофе шоп"]);

  // Устгах нь хоёр алхамтай.
  await send(page, "Ойрхон эмийн сан");
  await page.getByTestId("new-chat").click();
  await page.getByTestId("new-chat-keep").click();
  await page.getByTestId("chat-history-open").click();
  await expect(drawer.getByTestId("chat-history-item")).toHaveCount(1);
  await drawer.getByTestId("chat-history-delete").click();
  await drawer.getByTestId("chat-history-delete-confirm").click();
  await expect(drawer.getByTestId("chat-history-item")).toHaveCount(0);
});

test("өмнөх chat: ижил урттай хоёр chat-ыг сольж нээгээд дахин ачаалахад алдагдахгүй", async ({ page, context }) => {
  const point = randomUbPoint();
  await seedPlace(page.request, { name: `E2E Ижил кофе ${Date.now()}`, category: "cafe", ...point });
  await seedPlace(page.request, { name: `E2E Ижил эм ${Date.now()}`, category: "pharmacy", ...point });
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation(point);
  await signUp(page.request, "Ижил");
  await page.goto("/chat");
  await send(page, "Ойрхон кофе шоп");
  await expect(lastBot(page).getByTestId("place-card").first()).toBeVisible();
  await page.getByTestId("new-chat").click();
  await page.getByTestId("new-chat-keep").click();
  await send(page, "Ойрхон эмийн сан");
  await expect(lastBot(page).getByTestId("place-card").first()).toBeVisible();

  await page.getByTestId("chat-history-open").click();
  await page.getByTestId("chat-history-drawer").getByTestId("chat-history-item").getByRole("button").first().click();
  await expect(page.getByTestId("user-msg")).toHaveText(["Ойрхон кофе шоп"]);
  await page.reload();
  await expect(page.getByTestId("user-msg")).toHaveText(["Ойрхон кофе шоп"]);
  await page.getByTestId("chat-history-open").click();
  const items = page.getByTestId("chat-history-drawer").getByTestId("chat-history-item");
  await expect(items).toHaveCount(1);
  await expect(items).toContainText("Ойрхон эмийн сан");
});

test("компьютер: зүүн цэс (Шинэ chat, сүүлийн chat-ууд), газрын зураг chat дотор", async ({ page, context }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const point = randomUbPoint();
  await seedPlace(page.request, { name: `E2E Desk кофе ${Date.now()}`, category: "cafe", ...point });
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation(point);
  await signUp(page.request, "Desk");
  await page.goto("/chat");
  const side = page.getByTestId("chat-sidebar");
  await expect(side).toBeVisible();
  await expect(page.getByTestId("new-chat")).toBeHidden();
  await expect(side.getByTestId("new-chat-side")).toBeDisabled();

  await send(page, "Ойрхон кофе шоп");
  await expect(lastBot(page).getByTestId("place-card").first()).toBeVisible();
  await expect(page.getByTestId("chat-header")).toContainText("Ойрхон кофе шоп");
  await lastBot(page)
    .getByRole("button", { name: /Зураг дээр харах/ })
    .click();
  await expect(lastBot(page).locator("[data-testid=place-map], [data-testid=map-fallback]").first()).toBeVisible();
  await side.getByTestId("new-chat-side").click();
  await page.getByTestId("new-chat-keep").click();
  await expect(side.getByTestId("chat-history-item")).toHaveCount(1);
  await side.getByTestId("chat-history-item").getByRole("button").first().click();
  await expect(page.getByTestId("user-msg")).toHaveText(["Ойрхон кофе шоп"]);
});

/** /api/chat-ын хариуг хэсэг хэсгээр (Claude шиг) өгнө: `hold` бол эхний хэсгийн дараа зогсоно (хэрэглэгч хуудаснаас гарна). */
async function chunkedChat(page: import("@playwright/test").Page, parts: string[], opts: { hold?: boolean } = {}) {
  await page.addInitScript(
    ({ parts, hold }) => {
      const orig = window.fetch.bind(window);
      window.fetch = (input, init) => {
        const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
        if (!url.endsWith("/api/chat")) return orig(input, init);
        // Хуудас дахин ачаалахад ч зөвхөн анхны хүсэлт тасарна.
        const first = !sessionStorage.getItem("e2e-chat-held");
        sessionStorage.setItem("e2e-chat-held", "1");
        const enc = new TextEncoder();
        const signal = init?.signal;
        const body = new ReadableStream({
          async start(c) {
            c.enqueue(enc.encode(`${JSON.stringify({ t: "meta", source: "llm" })}\n`));
            for (let i = 0; i < parts.length; i++) {
              await new Promise((r) => setTimeout(r, 150));
              if (signal?.aborted) return c.error(new DOMException("aborted", "AbortError"));
              c.enqueue(enc.encode(`${JSON.stringify({ t: "text", v: parts[i] })}\n`));
              if (hold && first && i === 0) {
                await new Promise((_, rej) =>
                  signal?.addEventListener("abort", () => rej(new DOMException("aborted", "AbortError"))),
                );
              }
            }
            c.enqueue(enc.encode(`${JSON.stringify({ t: "done" })}\n`));
            c.close();
          },
        });
        return Promise.resolve(
          new Response(body, { status: 200, headers: { "content-type": "application/x-ndjson" } }),
        );
      };
    },
    { parts, hold: !!opts.hold },
  );
}

test("Claude-ийн хэсэг хэсгээр ирсэн хариу бүтнээрээ хадгалагдаж, өөр хуудас руу ороод буцахад таслагдахгүй", async ({
  page,
}) => {
  const parts = ["Хуурай арьсанд ", "чийгшүүлэх тос ", "тохиромжтой. ", "Бусдын review-аас харахад сайн."];
  await chunkedChat(page, parts);
  await signUp(page.request, "Хэсэг");
  await page.goto("/chat");
  await send(page, "Хуурай арьсанд ямар тос тохирох вэ?");
  await expect(lastBot(page)).toContainText(parts.join("").trim());
  await page.goto("/");
  await page.goto("/chat");
  await expect(lastBot(page)).toContainText(parts.join("").trim());
});

test('хариу бичигдэж байхад гарвал асуулт үлдэж, "Дахин асуух" товчоор дахин асууна', async ({ page }) => {
  const parts = ["Эхний хэсэг. ", "Дараагийн хэсэг."];
  await chunkedChat(page, parts, { hold: true });
  await signUp(page.request, "Тасрах");
  await page.goto("/chat");
  await send(page, "Хуурай арьсанд ямар тос тохирох вэ?");
  await expect(lastBot(page)).toContainText("Эхний хэсэг.");
  await page.goto("/");
  await page.goto("/chat");
  await expect(page.getByTestId("user-msg")).toHaveText(["Хуурай арьсанд ямар тос тохирох вэ?"]);
  await expect(page.getByTestId("chat-cut")).toBeVisible();
  await page.getByTestId("chat-retry").click();
  await expect(lastBot(page)).toContainText("Эхний хэсэг. Дараагийн хэсэг.");
  await expect(page.getByTestId("user-msg")).toHaveCount(1);
  await expect(page.getByTestId("chat-cut")).toHaveCount(0);
});

test("утас: ☰ цэснээс Home, Community руу очиж, chat-ын эхлэлд 6 санал карт байна", async ({ page }) => {
  await signUp(page.request, "Цэс");
  await page.goto("/chat");
  await expect(page.getByTestId("suggestion")).toHaveCount(6);
  await page.getByTestId("chat-history-open").click();
  await page.getByTestId("chat-history-drawer").getByRole("link", { name: "Home" }).click();
  await expect(page).toHaveURL(/\/$/);
  await page.getByRole("link", { name: "Community" }).click();
  await expect(page).toHaveURL(/\/community$/);
});

test('хадгалсан chat сэдвээрээ нэрлэгдэнэ: "Үгүй", байршлын хариуг гарчиг болгохгүй', async ({ page }) => {
  await signUp(page.request, "Гарчиг");
  await page.goto("/chat");
  await send(page, "Үгүй");
  await expect(page.getByTestId("user-msg")).toHaveCount(1);
  await send(page, "Шөнийн дэлгүүр");
  await expect(page.getByTestId("user-msg")).toHaveCount(2);
  await expect(page.getByTestId("chat-header")).toContainText("Шөнийн дэлгүүр");
  await page.getByTestId("new-chat").click();
  await page.getByTestId("new-chat-keep").click();
  await page.getByTestId("chat-history-open").click();
  await expect(page.getByTestId("chat-history-drawer").getByTestId("chat-history-item")).toHaveText([/Шөнийн дэлгүүр/]);
});
