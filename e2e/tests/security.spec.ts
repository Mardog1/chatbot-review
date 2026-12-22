import { createHmac, createPublicKey } from "node:crypto";
import { type APIRequestContext, expect, test } from "@playwright/test";
import { randomUbPoint, seedPlace, signUp, uniqueEmail } from "./helpers";

// Халдагчийн өнцгөөс шалгах тестүүд (decision 0027).

const bearer = (token: string) => ({ authorization: `Bearer ${token}` });
const b64 = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
const counts = (statuses: number[]) => {
  const out: Record<number, number> = {};
  for (const s of statuses) out[s] = (out[s] ?? 0) + 1;
  return out;
};
const writePost = (request: APIRequestContext, token: string, data: object) =>
  request.post("/api/posts", { headers: bearer(token), data });

test("нэг хэрэглэгч олон пост зэрэг илгээхэд сервер гацахгүй, 10-ын хязгаар давагдахгүй", async ({ request }) => {
  const { token } = await signUp(request);
  expect((await writePost(request, token, { body: "эхний", consent: true })).status()).toBe(201);
  const burst = await Promise.all(
    Array.from({ length: 30 }, (_, i) =>
      request.post("/api/posts", { headers: bearer(token), data: { body: `зэрэг ${i}` }, timeout: 10_000 }),
    ),
  );
  expect(counts(burst.map((r) => r.status()))).toEqual({ 201: 9, 429: 21 });
  expect(Number(burst.find((r) => r.status() === 429)!.headers()["retry-after"])).toBeGreaterThan(0);
  expect((await request.get("/api/readyz", { timeout: 3000 })).status()).toBe(200);
});

test("NUL тэмдэгт (\\u0000) 500 биш 400 болно", async ({ request }) => {
  const placeId = await seedPlace(request, { name: `E2E Nul ${Date.now()}`, category: "food", ...randomUbPoint() });
  const { token } = await signUp(request);
  const headers = bearer(token);
  const nul = "a\u0000b";
  const all = {
    register: await request.post("/api/auth/register", {
      data: { email: uniqueEmail("nul"), password: "supersecret1", displayName: nul },
    }),
    review: await request.post("/api/reviews", { headers, data: { placeId, rating: 5, body: nul, consent: true } }),
    post: await writePost(request, token, { body: nul, consent: true }),
    product: await request.post("/api/products", { headers, data: { name: nul } }),
    chat: await request.post("/api/chat", { headers, data: { messages: [{ role: "user", content: nul }] } }),
    query: await request.get("/api/products?q=a%00b"),
  };
  for (const [name, res] of Object.entries(all)) {
    expect(res.status(), name).toBe(400);
    expect((await res.json()).error, name).toBe("validation");
  }
  // Гүн үүрлэсэн бие шалгалтыг унагахгүй.
  const deep = await request.post("/api/auth/login", {
    headers: { "content-type": "application/json" },
    data: Buffer.from(`${"[".repeat(15_000)}${"]".repeat(15_000)}`),
  });
  expect(deep.status()).toBe(400);
});

test("хуурамч access token (alg=none, RS256→HS256, өөр хүний id) 401", async ({ request }) => {
  const [a, b] = [await signUp(request), await signUp(request)];
  const [head, body, sig] = a.token.split(".") as [string, string, string];
  const victim = JSON.parse(Buffer.from(b.token.split(".")[1]!, "base64url").toString()).sub;
  const claims = JSON.parse(Buffer.from(body, "base64url").toString());
  const { keys } = await (await request.get("/api/.well-known/jwks.json")).json();
  const pem = createPublicKey({ key: keys[0], format: "jwk" }).export({ type: "spki", format: "pem" });
  const hs = `${b64({ alg: "HS256", kid: keys[0].kid })}.${body}`;
  const forged = {
    none: `${b64({ alg: "none" })}.${body}.`,
    hs256: `${hs}.${createHmac("sha256", pem).update(hs).digest("base64url")}`,
    otherUser: `${head}.${b64({ ...claims, sub: victim })}.${sig}`,
  };
  expect((await request.get("/api/users/me", { headers: bearer(a.token) })).status()).toBe(200);
  for (const [name, token] of Object.entries(forged))
    expect((await request.get("/api/users/me", { headers: bearer(token) })).status(), name).toBe(401);
});

test("өөр хүний пост, сэтгэгдлийг устгаж чадахгүй; нэргүй зохиогч илрэхгүй", async ({ request }) => {
  const owner = await signUp(request, "Нууц нэр");
  const other = await signUp(request);
  const post = await (await writePost(request, owner.token, { body: "нэргүй", anonymous: true, consent: true })).json();
  const comment = await (
    await request.post(`/api/posts/${post.id}/comments`, { headers: bearer(owner.token), data: { body: "өөрийн" } })
  ).json();
  for (const path of [`/api/posts/${post.id}`, `/api/comments/${comment.id}`])
    expect((await request.delete(path, { headers: bearer(other.token) })).status(), path).toBe(404);

  const me = await (await request.get("/api/users/me", { headers: bearer(owner.token) })).json();
  const seen = await (await request.get(`/api/posts/${post.id}`, { headers: bearer(other.token) })).json();
  expect(seen.post).toMatchObject({ mine: false, author: "Нэргүй хэрэглэгч" });
  expect(JSON.stringify(seen)).not.toContain(me.id);
  expect(JSON.stringify(seen.post)).not.toContain("Нууц нэр");
  // Нэртэй сэтгэгдэл нь нэргүй постын эзэн мөн гэдгийг хэлэхгүй.
  expect(seen.comments[0].byPostAuthor).toBe(false);
});

test("нэг бүртгэлийн нууц үгийг олон IP-ээс таахыг хязгаарлана", async ({ request }) => {
  const { email } = await signUp(request);
  const login = (password: string) => request.post("/api/auth/login", { data: { email, password } });
  const tries = await Promise.all(Array.from({ length: 35 }, (_, i) => login(`wrong-pass-${i}`)));
  expect(counts(tries.map((r) => r.status()))).toEqual({ 401: 30, 429: 5 });
  const blocked = await login("supersecret1");
  expect(blocked.status()).toBe(429);
  expect(await blocked.json()).toEqual({ error: "rate_limited" });
  expect(Number(blocked.headers()["retry-after"])).toBeGreaterThan(0);
  // Бүртгэлгүй email мөн адил: бүртгэлтэй эсэх нь ялгарахгүй.
  const ghost = uniqueEmail("ghost");
  const ghosts = await Promise.all(
    Array.from({ length: 31 }, () => request.post("/api/auth/login", { data: { email: ghost, password: "x" } })),
  );
  expect(counts(ghosts.map((r) => r.status()))).toEqual({ 401: 30, 429: 1 });
});

test("код дахин авах хариу нь email бүртгэлтэй эсэхийг задруулахгүй", async ({ request }) => {
  const resend = (email: string) => request.post("/api/auth/otp/resend", { data: { email } });
  const verified = (await signUp(request)).email;
  const ghost = uniqueEmail("ghost");
  // signUp бүртгүүлэхдээ нэг код авсан тул бүртгэлгүй хаягт мөн нэг удаа илгээнэ.
  expect((await resend(ghost)).status()).toBe(202);
  for (const email of [verified, ghost]) {
    const res = await resend(email);
    expect(res.status(), email).toBe(429);
    expect(await res.json()).toEqual({ error: "otp_cooldown" });
    expect(Number(res.headers()["retry-after"])).toBeGreaterThan(0);
  }
});

test("нэр: хараал, харагдахгүй тэмдэгт, 'Нэргүй хэрэглэгч' гэж дүр эсгэхийг хориглоно", async ({ request }) => {
  const register = (displayName: string) =>
    request.post("/api/auth/register", {
      data: { email: uniqueEmail("name"), password: "supersecret1", displayName },
    });
  const profane = await register("novsh");
  expect(profane.status()).toBe(400);
  expect((await profane.json()).error).toBe("profanity");
  for (const bad of ["\u200b\u202e", "\u200d", "Нэргүй хэрэглэгч", "нэргүй\u200b  ХЭРЭГЛЭГЧ"]) {
    const res = await register(bad);
    expect(res.status(), JSON.stringify(bad)).toBe(400);
    expect((await res.json()).fields).toEqual(["displayName"]);
  }
  for (const good of ["Б.Туяа", "김민수", "👩‍💻 Dev"]) expect((await register(good)).status(), good).toBe(201);
});

test("бараа: солонгос, япон нэрүүд хоорондоо холилдохгүй; хоосон түлхүүртэй хайлт бүгдийг буцаахгүй", async ({
  request,
}) => {
  const { token } = await signUp(request);
  const add = async (name: string) => {
    const res = await request.post("/api/products", { headers: bearer(token), data: { name } });
    return { status: res.status(), body: await res.json() };
  };
  const tag = [...String(Date.now())].map((d) => "가나다라마바사아자차"[Number(d)]).join("");
  const korean = await add(`설화수 ${tag}`);
  const japanese = await add(`資生堂 ${tag}`);
  expect([korean.status, japanese.status]).toEqual([201, 201]);
  expect(japanese.body.id).not.toBe(korean.body.id);
  expect((await add(`설화수${tag}`)).body.id).toBe(korean.body.id);

  const search = async (q: string) =>
    (await (await request.get(`/api/products?q=${encodeURIComponent(q)}`)).json()).items as { id: string }[];
  expect((await search(`설화수 ${tag}`)).map((p) => p.id)).toEqual([korean.body.id]);
  expect(await search("%")).toEqual([]);
  expect((await add("!!!")).status).toBe(400);
});

test("SQL, LIKE тэмдэгттэй хайлт алдаа өгөхгүй, өөр зүйл буцаахгүй", async ({ request }) => {
  for (const q of ["' OR 1=1--", "'; DROP TABLE auth.accounts;--", "\\", "%", "_"])
    for (const path of ["products", "places/search"]) {
      const res = await request.get(`/api/${path}?q=${encodeURIComponent(q)}`);
      expect(res.status(), `${path} ${q}`).toBe(200);
      expect((await res.json()).items, `${path} ${q}`).toEqual([]);
    }
});

test("нэг хэрэглэгчийн бичих үйлдэл (бараа, review, санал) хязгаартай", async ({ request }) => {
  const { token } = await signUp(request);
  const vote = () =>
    request.post(`/api/reviews/${crypto.randomUUID()}/vote`, { headers: bearer(token), data: { on: true } });
  const all = await Promise.all(Array.from({ length: 125 }, vote));
  expect(counts(all.map((r) => r.status()))).toEqual({ 404: 120, 429: 5 });
  const product = await request.post("/api/products", { headers: bearer(token), data: { name: `Spam ${Date.now()}` } });
  expect(product.status()).toBe(429);
  expect(Number(product.headers()["retry-after"])).toBeGreaterThan(0);
});

test("X-Forwarded-For хуурамчаар бичээд IP-ийн хязгаарыг тойрч чадахгүй", async ({ request }) => {
  const remaining = async (ip: string) =>
    Number(
      (await request.post("/api/auth/login", { headers: { "x-forwarded-for": ip }, data: {} })).headers()[
        "x-ratelimit-remaining"
      ],
    );
  const first = await remaining("203.0.113.1");
  const second = await remaining("203.0.113.2");
  // Минут солигдвол тоолуур шинэчлэгдэнэ; бусад үед өөр "IP" мөн нэг тоолуурт орно.
  if (second > first) expect(await remaining("203.0.113.3")).toBeLessThan(second);
  else expect(second).toBeLessThan(first);
});
