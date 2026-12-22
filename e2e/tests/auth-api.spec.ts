import { type APIRequestContext, expect, test } from "@playwright/test";
import { CSRF, readOtp, uniqueEmail } from "./helpers";

async function verifiedUser(request: APIRequestContext) {
  const email = uniqueEmail("api");
  await request.post("/api/auth/register", { data: { email, password: "supersecret1", displayName: "Туяа" } });
  const code = await readOtp(request, email);
  const res = await request.post("/api/auth/verify", { data: { email, code } });
  expect(res.status()).toBe(200);
  const setCookie = res.headers()["set-cookie"] ?? "";
  const rt = setCookie.match(/rt=([^;]+)/)?.[1];
  return { email, accessToken: (await res.json()).accessToken as string, rt: rt! };
}

test("refresh cookie httpOnly, SameSite=Strict; /users/me access token-оор ажиллана", async ({ request }) => {
  const email = uniqueEmail("cookie");
  await request.post("/api/auth/register", { data: { email, password: "supersecret1" } });
  const code = await readOtp(request, email);
  const res = await request.post("/api/auth/verify", { data: { email, code } });
  const cookie = res.headers()["set-cookie"];
  expect(cookie).toMatch(/HttpOnly/i);
  expect(cookie).toMatch(/SameSite=Strict/i);
  expect(cookie).toMatch(/Path=\/api\/auth/);

  const { accessToken } = await res.json();
  const me = await request.get("/api/users/me", { headers: { authorization: `Bearer ${accessToken}` } });
  expect(me.status()).toBe(200);
  expect((await me.json()).displayName).toBe(email.split("@")[0]);
});

test("token-гүй эсвэл хуурамч token-оор /users/me 401", async ({ request }) => {
  expect((await request.get("/api/users/me")).status()).toBe(401);
  const bad = await request.get("/api/users/me", { headers: { authorization: "Bearer abc.def.ghi" } });
  expect(bad.status()).toBe(401);
});

test("refresh rotation: хуучин refresh token дахин ашиглавал бүх session хүчингүй", async ({ playwright }) => {
  const ctx = await playwright.request.newContext({ baseURL: test.info().project.use.baseURL });
  const { rt } = await verifiedUser(ctx);
  const plain = await playwright.request.newContext({ baseURL: test.info().project.use.baseURL });
  const call = (token: string) => plain.post("/api/auth/refresh", { headers: { ...CSRF, cookie: `rt=${token}` } });

  const first = await call(rt);
  expect(first.status()).toBe(200);
  const rt2 = first.headers()["set-cookie"]!.match(/rt=([^;]+)/)![1]!;

  // Шинэ token ашиглагдсаны дараа хуучин token-ийг дахин ашиглах = хулгайлагдсан гэж үзнэ
  const second = await call(rt2);
  expect(second.status()).toBe(200);
  const rt3 = second.headers()["set-cookie"]!.match(/rt=([^;]+)/)![1]!;
  expect((await call(rt)).status()).toBe(401);
  // Үүний дараа шинэ token ч ажиллахгүй
  expect((await call(rt3)).status()).toBe(401);
  await ctx.dispose();
  await plain.dispose();
});

test("refresh тасарсан (хуудас дахин ачаалсан): саяхан солигдсон token-оор дахин refresh хийж болно, хэрэглэгч гарахгүй", async ({
  playwright,
}) => {
  const ctx = await playwright.request.newContext({ baseURL: test.info().project.use.baseURL });
  const { rt } = await verifiedUser(ctx);
  const plain = await playwright.request.newContext({ baseURL: test.info().project.use.baseURL });
  const call = (token: string) => plain.post("/api/auth/refresh", { headers: { ...CSRF, cookie: `rt=${token}` } });
  const cookie = (r: Awaited<ReturnType<typeof call>>) => r.headers()["set-cookie"]!.match(/rt=([^;]+)/)![1]!;

  expect((await call(rt)).status()).toBe(200); // хариу (шинэ cookie) browser-т хүрээгүй гэж үзнэ
  const again = await call(rt); // хуучин cookie-оор дахин
  expect(again.status()).toBe(200);
  const third = await call(rt); // дахин тасарсан ч
  expect(third.status()).toBe(200);
  const latest = await call(cookie(third));
  expect(latest.status()).toBe(200);
  // Хүрээгүй байсан token ашиглагдахгүй
  expect((await call(cookie(again))).status()).toBe(401);
  await ctx.dispose();
  await plain.dispose();
});

test("CSRF header-гүй refresh татгалзана", async ({ request }) => {
  const { rt } = await verifiedUser(request);
  const res = await request.post("/api/auth/refresh", { headers: { cookie: `rt=${rt}` } });
  expect(res.status()).toBe(403);
});

test("баталгаажсан email-ээр дахин бүртгүүлэх боломжгүй, баталгаажаагүй нь нэвтрэх боломжгүй", async ({ request }) => {
  const { email } = await verifiedUser(request);
  expect((await request.post("/api/auth/register", { data: { email, password: "anotherpass1" } })).status()).toBe(409);

  const email2 = uniqueEmail("nov");
  await request.post("/api/auth/register", { data: { email: email2, password: "supersecret1" } });
  const login = await request.post("/api/auth/login", { data: { email: email2, password: "supersecret1" } });
  expect(login.status()).toBe(403);
  expect((await login.json()).error).toBe("email_not_verified");
});

test("OTP 5 удаа буруу оруулбал түгжигдэнэ", async ({ request }) => {
  const email = uniqueEmail("otp");
  await request.post("/api/auth/register", { data: { email, password: "supersecret1" } });
  const code = await readOtp(request, email);
  const wrong = code === "111111" ? "222222" : "111111";
  for (let i = 0; i < 5; i++) {
    expect((await request.post("/api/auth/verify", { data: { email, code: wrong } })).status()).toBe(400);
  }
  const locked = await request.post("/api/auth/verify", { data: { email, code } });
  expect(locked.status()).toBe(429);
});

test("буруу оролт 400, нууц үг 8-аас богино бол татгалзана", async ({ request }) => {
  const res = await request.post("/api/auth/register", { data: { email: "not-an-email", password: "short" } });
  expect(res.status()).toBe(400);
  expect((await res.json()).fields).toEqual(expect.arrayContaining(["email", "password"]));
});

test("logout дараа refresh ажиллахгүй", async ({ request }) => {
  const { rt } = await verifiedUser(request);
  const out = await request.post("/api/auth/logout", { headers: { ...CSRF, cookie: `rt=${rt}` } });
  expect(out.status()).toBe(204);
  expect((await request.post("/api/auth/refresh", { headers: { ...CSRF, cookie: `rt=${rt}` } })).status()).toBe(401);
});

test("JWKS public key нийтлэгдсэн, private хэсэг байхгүй", async ({ request }) => {
  const res = await request.get("/api/.well-known/jwks.json");
  const { keys } = await res.json();
  expect(keys[0].kty).toBe("RSA");
  expect(keys[0].d).toBeUndefined();
});

test("security header-үүд", async ({ request }) => {
  const web = await request.get("/login");
  expect(web.headers()["x-frame-options"]).toBe("DENY");
  expect(web.headers()["x-powered-by"]).toBeUndefined();
  const api = await request.get("/api/healthz");
  expect(api.headers()["x-content-type-options"]).toBe("nosniff");
});

test("хоёр, гурван tab зэрэг refresh хийхэд хэн нь ч гарахгүй", async ({ playwright }) => {
  const ctx = await playwright.request.newContext({ baseURL: test.info().project.use.baseURL });
  const { rt } = await verifiedUser(ctx);
  const plain = await playwright.request.newContext({ baseURL: test.info().project.use.baseURL });
  const refresh = () => plain.post("/api/auth/refresh", { headers: { ...CSRF, cookie: `rt=${rt}` } });
  const tabs = await Promise.all([refresh(), refresh(), refresh()]);
  expect(tabs.map((r) => r.status())).toEqual([200, 200, 200]);
});

test("OTP: зэрэг илгээсэн олон таамаг 5 удаагийн хязгаарыг давахгүй", async ({ request }) => {
  const email = uniqueEmail("otp-race");
  await request.post("/api/auth/register", { data: { email, password: "supersecret1" } });
  const code = await readOtp(request, email);
  const wrong = code === "000000" ? "111111" : "000000";
  const guesses = await Promise.all(
    Array.from({ length: 20 }, () => request.post("/api/auth/verify", { data: { email, code: wrong } })),
  );
  expect(guesses.filter((r) => r.status() === 400)).toHaveLength(5);
  expect(guesses.filter((r) => r.status() === 429)).toHaveLength(15);
});

test("өөр хүн ижил email-ээр бүртгүүлсэн ч баталгаажуулсан хүний нууц үг, нэр үлдэнэ", async ({ playwright }) => {
  const baseURL = test.info().project.use.baseURL;
  const owner = await playwright.request.newContext({ baseURL });
  const other = await playwright.request.newContext({ baseURL });
  const email = uniqueEmail("hijack");
  await owner.post("/api/auth/register", { data: { email, password: "owner-secret1", displayName: "Эзэн" } });
  await other.post("/api/auth/register", { data: { email, password: "other-secret1", displayName: "Өөр хүн" } });
  const code = await readOtp(owner, email);
  const res = await owner.post("/api/auth/verify", { data: { email, code } });
  expect(res.status()).toBe(200);
  const { accessToken } = await res.json();
  const me = await owner.get("/api/users/me", { headers: { authorization: `Bearer ${accessToken}` } });
  expect((await me.json()).displayName).toBe("Эзэн");
  expect((await other.post("/api/auth/login", { data: { email, password: "other-secret1" } })).status()).toBe(401);
  expect((await owner.post("/api/auth/login", { data: { email, password: "owner-secret1" } })).status()).toBe(200);
});

test("бүртгүүлсэн browser биш бол код зөв ч нууц үг шаардана; буруу кодод үүнийг хэлэхгүй", async ({ playwright }) => {
  const baseURL = test.info().project.use.baseURL;
  const first = await playwright.request.newContext({ baseURL });
  const phone = await playwright.request.newContext({ baseURL });
  const email = uniqueEmail("device");
  await first.post("/api/auth/register", { data: { email, password: "first-secret1" } });
  const code = await readOtp(first, email);
  const wrong = await phone.post("/api/auth/verify", {
    data: { email, code: code === "000000" ? "111111" : "000000" },
  });
  expect((await wrong.json()).error).toBe("invalid_code");
  const need = await phone.post("/api/auth/verify", { data: { email, code } });
  expect(need.status()).toBe(409);
  expect((await need.json()).error).toBe("password_required");
  const ok = await phone.post("/api/auth/verify", { data: { email, code, password: "phone-secret1" } });
  expect(ok.status()).toBe(200);
  expect((await first.post("/api/auth/login", { data: { email, password: "first-secret1" } })).status()).toBe(401);
  expect((await first.post("/api/auth/login", { data: { email, password: "phone-secret1" } })).status()).toBe(200);
});

test("ижил email-ээр зэрэг бүртгүүлэхэд алдаа гарахгүй", async ({ request }) => {
  const email = uniqueEmail("reg-race");
  const all = await Promise.all(
    [1, 2, 3].map(() => request.post("/api/auth/register", { data: { email, password: "supersecret1" } })),
  );
  expect(all.map((r) => r.status())).toEqual([201, 201, 201]);
});
