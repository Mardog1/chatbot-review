import { type APIRequestContext, expect, test } from "@playwright/test";
import { randomUbPoint, seedPlace, signUp } from "./helpers";

const bearer = (token: string) => ({ authorization: `Bearer ${token}` });
async function newPost(request: APIRequestContext, token: string, data: Record<string, unknown>) {
  const res = await request.post("/api/posts", { headers: bearer(token), data: { consent: true, ...data } });
  expect(res.status(), await res.text()).toBe(201);
  return (await res.json()) as { id: string; author: string };
}

test("community API: нэвтрэлт, анхны зөвшөөрөл, хараал, газар шалгана", async ({ request }) => {
  const placeId = await seedPlace(request, { name: `E2E Пост ${Date.now()}`, category: "food", ...randomUbPoint() });
  const { token } = await signUp(request, "Пост");
  const post = (data: object) => request.post("/api/posts", { headers: bearer(token), data });

  expect((await request.post("/api/posts", { data: { body: "сайн уу", consent: true } })).status()).toBe(401);
  const noConsent = await post({ body: "сайн уу" });
  expect(noConsent.status()).toBe(400);
  expect((await noConsent.json()).error).toBe("consent_required");
  // Татгалзсан хүсэлт зөвшөөрөл бүртгэхгүй
  expect(await (await request.get("/api/me/community", { headers: bearer(token) })).json()).toEqual({
    consented: false,
  });

  expect((await post({ consent: true })).status()).toBe(400); // хоосон
  expect((await post({ good: "Газаргүй магтаал", consent: true })).status()).toBe(400);
  expect((await post({ placeId: crypto.randomUUID(), good: "x", consent: true })).status()).toBe(404);
  const bad = await post({ placeId, good: "Гоё", bad: "ene novsh gazar", consent: true });
  expect((await bad.json()).error).toBe("profanity");

  expect((await post({ placeId, good: "Гоё", consent: true })).status()).toBe(201);
  // Зөвшөөрлийг нэг л удаа асууна
  expect((await post({ body: "Дахиад нэг" })).status()).toBe(201);
});

test("community API: газар, төрлөөр шүүх; санал дээш/доош/буцаах; спамын хязгаар", async ({ request }) => {
  const placeId = await seedPlace(request, { name: `E2E Шүүлт ${Date.now()}`, category: "cafe", ...randomUbPoint() });
  const { token } = await signUp(request, "Шүүлт");
  const praise = await newPost(request, token, { placeId, good: "Кофе нь гоё" });
  const mixed = await newPost(request, token, { placeId, good: "Тухтай", bad: "Үнэтэй" });
  const talk = await newPost(request, token, { placeId, body: "Хэдэн цагт хаадаг вэ?" });
  const ids = async (qs: string) =>
    (await (await request.get(`/api/posts?place=${placeId}&${qs}`)).json()).items.map((p: { id: string }) => p.id);
  expect(await ids("sort=new")).toEqual([talk.id, mixed.id, praise.id]);
  expect(await ids("sort=new&filter=praise")).toEqual([mixed.id, praise.id]);
  expect(await ids("sort=new&filter=critique")).toEqual([mixed.id]);
  expect(await ids("sort=new&filter=talk")).toEqual([talk.id]);

  const vote = async (value: number) =>
    (await request.post(`/api/posts/${praise.id}/vote`, { headers: bearer(token), data: { value } })).json();
  expect(await vote(1)).toEqual({ score: 1, myVote: 1 });
  expect(await vote(1)).toEqual({ score: 1, myVote: 1 });
  expect((await ids("sort=hot"))[0]).toBe(praise.id);
  expect(await vote(-1)).toEqual({ score: -1, myVote: -1 });
  expect((await ids("sort=hot")).at(-1)).toBe(praise.id);
  expect(await vote(0)).toEqual({ score: 0, myVote: 0 });

  for (let i = 0; i < 7; i++) await newPost(request, token, { placeId, body: `Пост ${i}` });
  const limited = await request.post("/api/posts", { headers: bearer(token), data: { placeId, body: "11 дэх" } });
  expect(limited.status()).toBe(429);
});

test("community API: нэргүй зохиогчийг илчлэхгүй; зөвхөн өөрийнхөө бичсэнийг устгана", async ({ request }) => {
  const a = await signUp(request, "Нууц Зохиогч");
  const b = await signUp(request, "Бусад");
  const post = await newPost(request, a.token, { body: "Нэргүй асуулт", anonymous: true });
  const comment = async (token: string, data: object) =>
    (
      await request.post(`/api/posts/${post.id}/comments`, { headers: bearer(token), data: { consent: true, ...data } })
    ).json();
  const named = await comment(a.token, { body: "Нэрээрээ бичлээ" });
  const anon = await comment(a.token, { body: "Нэргүй үргэлжлүүлье", anonymous: true });
  expect(named.byPostAuthor).toBe(false); // эс бөгөөс нэргүй постын эзэн нь тодорхой болно
  expect(anon.byPostAuthor).toBe(true);
  const seen = await (await request.get(`/api/posts/${post.id}`, { headers: bearer(b.token) })).text();
  expect(JSON.parse(seen).post.author).toBe("Нэргүй хэрэглэгч");
  expect(seen).not.toContain("account");

  const del = (token: string, path: string) => request.delete(`/api${path}`, { headers: bearer(token) });
  expect((await del(b.token, `/posts/${post.id}`)).status()).toBe(404);
  expect((await del(b.token, `/comments/${named.id}`)).status()).toBe(404);

  // Хариулттай сэтгэгдэл: мөр үлдэж, текст ба нэр арилна
  const reply = await comment(b.token, { body: "Хариулт", parentId: named.id });
  expect((await del(a.token, `/comments/${named.id}`)).status()).toBe(204);
  expect((await del(a.token, `/comments/${named.id}`)).status()).toBe(404);
  const after = await (await request.get(`/api/posts/${post.id}`)).json();
  expect(after.post.commentCount).toBe(2);
  const gone = after.comments.find((c: { id: string }) => c.id === named.id);
  expect(gone).toMatchObject({ deleted: true, body: "", author: "" });
  expect(after.comments.map((c: { id: string }) => c.id)).toContain(reply.id);
  // Устсан сэтгэгдэлд, өөр постын сэтгэгдэлд хариулахгүй
  expect((await comment(b.token, { body: "x", parentId: named.id })).error).toBe("comment_not_found");

  expect((await del(a.token, `/posts/${post.id}`)).status()).toBe(204);
  expect((await request.get(`/api/posts/${post.id}`)).status()).toBe(404);
});

test("community: газрыг латинаар хайж сонгоод магтаж, шүүмжилнэ → зочин уншина → сэтгэгдэл, хариулт", async ({
  page,
  browser,
}) => {
  const stamp = Date.now();
  await seedPlace(page.request, { name: `Туршилтын Зоогийн ${stamp}`, category: "food", ...randomUbPoint() });
  await signUp(page.request, "Болд");
  await page.goto("/community");

  const form = page.getByTestId("composer");
  await form.getByRole("button", { name: "Магтах" }).click();
  await form.getByLabel("Газрын нэр").fill(`turshiltiin zoogiin ${stamp}`);
  await form
    .getByTestId("place-options")
    .getByRole("button", { name: `Туршилтын Зоогийн ${stamp}` })
    .click();
  await expect(form.getByTestId("picked-place")).toContainText("Туршилтын Зоогийн");
  await form.getByLabel("Юу нь болж байсан бэ?").fill(`Хуушуур нь амттай ${stamp}`);
  await form.getByRole("button", { name: "Болохгүй байсан зүйлийг" }).click();
  await form.getByLabel("Юу нь болохгүй байсан бэ?").fill("Зогсоолгүй");
  await expect(form.getByRole("button", { name: "Нийтлэх" })).toBeDisabled();
  await form.getByLabel("Ойлголоо, зөвшөөрч байна").check();
  await form.getByRole("button", { name: "Нийтлэх" }).click();

  const post = page.getByTestId("post").filter({ hasText: `Хуушуур нь амттай ${stamp}` });
  await expect(post.getByTestId("post-good")).toContainText("Хуушуур");
  await expect(post.getByTestId("post-bad")).toContainText("Зогсоолгүй");

  // Нэвтрээгүй хүн уншина, санал өгөхөд нэвтрэх хуудас руу
  const guest = await browser.newContext();
  const g = await guest.newPage();
  await g.goto("/community");
  await g.getByRole("tab", { name: "Шинэ" }).click();
  const seen = g.getByTestId("post").filter({ hasText: `Хуушуур нь амттай ${stamp}` });
  await expect(seen.getByTestId("author")).toHaveText("Болд");
  await seen.getByRole("button", { name: "Дэмжих", exact: true }).click();
  await expect(g).toHaveURL(/\/login\?next=%2Fcommunity$/);
  await guest.close();

  // Сэтгэгдэл, хариулт; зөвшөөрлийг дахин асуухгүй
  await post.getByTestId("post-comments").click();
  await page.getByRole("textbox", { name: "Сэтгэгдэл бичих" }).fill("Би ч бас явсан");
  await expect(page.getByLabel("Ойлголоо, зөвшөөрч байна")).toHaveCount(0);
  await page.getByRole("button", { name: "Илгээх" }).click();
  await expect(page.getByTestId("comment-body")).toHaveText("Би ч бас явсан");
  await expect(page.getByRole("heading", { name: "Сэтгэгдэл (1)" })).toBeVisible();
  await page.getByRole("button", { name: "Хариулах" }).click();
  await page.getByRole("textbox", { name: "Хариулт бичих" }).fill("Хэзээ?");
  await page.getByRole("form", { name: "Хариулт бичих" }).getByRole("button", { name: "Илгээх" }).click();
  await expect(page.getByTestId("comment").getByTestId("comment").getByTestId("comment-body")).toHaveText("Хэзээ?");

  // Постоо устгана
  await page.getByTestId("post").getByRole("button", { name: "Устгах" }).click();
  await page.getByRole("button", { name: "Тийм, устга" }).click();
  await expect(page).toHaveURL(/\/community$/);
  await expect(page.getByTestId("post").filter({ hasText: `Хуушуур нь амттай ${stamp}` })).toHaveCount(0);
});

test("community: газрын хуудаснаас 'Ярилцах' → газар нь сонгогдсон, зөвхөн тэр газрын пост", async ({ page }) => {
  const name = `E2E Ярилцах ${Date.now()}`;
  const placeId = await seedPlace(page.request, { name, category: "cafe", ...randomUbPoint() });
  const { token } = await signUp(page.request, "Сараа");
  await newPost(page.request, token, { body: `Өөр яриа ${name}` });
  await newPost(page.request, token, { placeId, bad: "Чимээтэй" });

  await page.goto(`/places/${placeId}`);
  await page.getByTestId("discuss-place").click();
  await expect(page.getByTestId("community-place")).toContainText(name);
  await expect(page.getByTestId("post")).toHaveCount(1);
  await expect(page.getByTestId("post")).toContainText("Чимээтэй");
  await page.getByRole("button", { name: "Шүүмжлэх" }).click();
  await expect(page.getByTestId("picked-place")).toContainText(name);

  // Газар руу ороод "Community" гэж буцна
  await page.getByTestId("post-place").click();
  await expect(page.getByRole("heading", { name })).toBeVisible();
  await expect(page.getByTestId("back-link")).toHaveText("Community");
});

test("community: нэвтрэлт удаан сэргээгдэхэд санал, хариулах товч нэвтэрсэн хүнийг login руу шилжүүлэхгүй", async ({
  page,
}) => {
  const placeId = await seedPlace(page.request, {
    name: `E2E Удаан ${Date.now()}`,
    category: "cafe",
    ...randomUbPoint(),
  });
  const { token } = await signUp(page.request, "Удаан");
  const post = await newPost(page.request, token, { placeId, good: "Тухтай" });
  const auth = { headers: bearer(token) };
  await page.request.post(`/api/posts/${post.id}/comments`, { ...auth, data: { body: "Тийм ээ" } });
  await page.request.post("/api/reviews", {
    ...auth,
    data: { placeId, rating: 5, body: "Удаан review", consent: true },
  });
  await page.route("**/api/auth/refresh", async (route) => {
    await new Promise((r) => setTimeout(r, 1500));
    await route.continue();
  });
  // Товч гарч ирмэгц дарна: нэвтрэлт тодорхой болоогүй байхад нэвтрээгүй гэж үзэж болохгүй.
  await page.goto(`/community?place=${placeId}`);
  await page.getByRole("button", { name: "Дэмжих", exact: true }).click();
  await expect(page.getByTestId("post").getByTestId("score")).toHaveText("1");

  await page.goto(`/community/${post.id}`);
  await page.getByTestId("comment").getByRole("button", { name: "Дэмжих", exact: true }).click();
  await expect(page.getByTestId("comment").getByTestId("score")).toHaveText("1");
  await page.reload();
  await page.getByRole("button", { name: "Хариулах" }).click();
  await expect(page.getByRole("textbox", { name: "Хариулт бичих" })).toBeVisible();

  await page.goto("/");
  const review = page.getByTestId("review").filter({ hasText: `E2E Удаан` }).first();
  await review.getByRole("button", { name: "Upvote" }).click();
  await expect(review.getByTestId("score")).toHaveText("1");

  await page.goto(`/places/${placeId}`);
  await page.getByTestId("save-place").click();
  await expect(page.getByTestId("save-place")).toHaveAttribute("aria-pressed", "true");
});
