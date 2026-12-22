import { expect, test } from "@playwright/test";
import { randomUbPoint, seedPlace, signUp } from "./helpers";

// HTTP стандарт (RFC 9110, 9111): status код, header, алдааны нэг хэлбэр `{ error: "<код>" }`. docs/http-api.md.

const JSON_TYPE = { "content-type": "application/json" };

test("байхгүй зам 404, буруу method 405 ба Allow", async ({ request }) => {
  const missing = await request.get("/api/no-such-route");
  expect(missing.status()).toBe(404);
  expect(await missing.json()).toEqual({ error: "not_found" });

  const wrong = await request.delete("/api/places");
  expect(wrong.status()).toBe(405);
  expect(await wrong.json()).toEqual({ error: "method_not_allowed" });
  expect(wrong.headers().allow).toBe("GET, HEAD");

  // Параметртэй зам: бүртгэлтэй бүх method.
  const saved = await request.get(`/api/places/${crypto.randomUUID()}/save`);
  expect(saved.status()).toBe(405);
  expect(saved.headers().allow).toBe("DELETE, PUT");
});

test("буруу бие: JSON биш 400, төрөл буруу 415, хэт том 413, бүгд тогтмол кодтой", async ({ request }) => {
  const login = (data: string, headers: Record<string, string>) =>
    request.post("/api/auth/login", { data: Buffer.from(data), headers });
  const cases = [
    { res: await login("{bad", JSON_TYPE), status: 400, error: "invalid_json" },
    { res: await login("", JSON_TYPE), status: 400, error: "invalid_json" },
    { res: await login('{"__proto__":{"a":1}}', JSON_TYPE), status: 400, error: "invalid_json" },
    { res: await login("<a/>", { "content-type": "application/xml" }), status: 415, error: "unsupported_media_type" },
    { res: await login("{}", { "content-type": "text/plain" }), status: 415, error: "unsupported_media_type" },
    {
      res: await login(`{"email":"${"x".repeat(40_000)}"}`, JSON_TYPE),
      status: 413,
      error: "payload_too_large",
    },
  ];
  for (const { res, status, error } of cases) {
    expect(res.status(), error).toBe(status);
    expect(await res.json()).toEqual({ error });
  }
});

test("401 нь WWW-Authenticate-тай, Bearer схемийн том жижиг үсэг хамаагүй", async ({ request }) => {
  const anonymous = await request.get("/api/users/me");
  expect(anonymous.status()).toBe(401);
  expect(anonymous.headers()["www-authenticate"]).toMatch(/^Bearer/);

  const { token } = await signUp(request);
  expect((await request.get("/api/users/me", { headers: { authorization: `bearer ${token}` } })).status()).toBe(200);
});

test("хувийн болон алдааны хариуг cache-лэхгүй, нийтийн жагсаалтыг л cache-лнэ", async ({ request }) => {
  const id = await seedPlace(request, { name: `E2E Cache ${Date.now()}`, category: "food", ...randomUbPoint() });
  const { token } = await signUp(request);
  const auth = { authorization: `Bearer ${token}` };
  const cache = async (path: string, headers = {}) =>
    (await request.get(`/api${path}`, { headers })).headers()["cache-control"];
  for (const path of ["/users/me", "/me/reviews", "/me/saved-places", "/me/interests", `/places/${id}`, "/posts"])
    expect(await cache(path, auth), path).toBe("no-store");
  expect(await cache("/users/me"), "401").toBe("no-store");
  expect(await cache("/places?category=wrong"), "400").toBe("no-store");
  expect(await cache("/places")).toBe("public, max-age=60");
});

test("нэвтрэлтийн token-той хариуг cache-лэхгүй", async ({ request }) => {
  const { email } = await signUp(request);
  const res = await request.post("/api/auth/login", { data: { email, password: "supersecret1" } });
  expect(res.status()).toBe(200);
  expect(res.headers()["cache-control"]).toBe("no-store");
});

test("review шинээр үүсвэл 201, шинэчилбэл 200", async ({ request }) => {
  const placeId = await seedPlace(request, { name: `E2E Status ${Date.now()}`, category: "food", ...randomUbPoint() });
  const { token } = await signUp(request);
  const send = (rating: number) =>
    request.post("/api/reviews", {
      headers: { authorization: `Bearer ${token}` },
      data: { placeId, rating, consent: true },
    });
  expect((await send(5)).status()).toBe(201);
  expect((await send(3)).status()).toBe(200);
});

test("chat: зөвшөөрсөн хэмжээний (12 × 2000 тэмдэгт) кирилл түүх 413 болохгүй", async ({ request }) => {
  const { token } = await signUp(request);
  const messages = Array.from({ length: 11 }, (_, i) => ({
    role: i % 2 ? "assistant" : "user",
    content: "б".repeat(2000),
  }));
  const res = await request.post("/api/chat", { headers: { authorization: `Bearer ${token}` }, data: { messages } });
  expect(res.status()).toBe(200);
});

test("API хариу хуудас болж ажиллахгүй, хуудас өөр сайтад хүрээлэгдэхгүй (CSP)", async ({ request }) => {
  expect((await request.get("/api/healthz")).headers()["content-security-policy"]).toBe(
    "default-src 'none';frame-ancestors 'none'",
  );
  const web = (await request.get("/login")).headers()["content-security-policy"] ?? "";
  for (const rule of ["frame-ancestors 'none'", "object-src 'none'", "base-uri 'self'", "form-action 'self'"])
    expect(web).toContain(rule);
});
