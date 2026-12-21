import { expect, test } from "@playwright/test";
import { randomUbPoint, seedPlace, signUp } from "./helpers";

test("community feed болон газрын жагсаалт нэвтрэхгүйгээр нээгдэнэ", async ({ request }) => {
  expect((await request.get("/api/community/feed")).status()).toBe(200);
  const places = await request.get("/api/places?category=fuel");
  expect(places.status()).toBe(200);
  expect(await places.json()).toHaveProperty("items");
});

test("review: нэвтрэлт, зөвшөөрөл, хараал, газар шалгана; upvote давхардахгүй", async ({ request }) => {
  const placeId = await seedPlace(request, { name: `E2E API ${Date.now()}`, category: "food", ...randomUbPoint() });
  const ok = { placeId, rating: 4, body: "Сайхан", anonymous: true, consent: true };

  expect((await request.post("/api/reviews", { data: ok })).status()).toBe(401);

  const { token } = await signUp(request, "Апи");
  const auth = { authorization: `Bearer ${token}` };
  expect((await request.post("/api/reviews", { headers: auth, data: { ...ok, consent: false } })).status()).toBe(400);
  const bad = await request.post("/api/reviews", { headers: auth, data: { ...ok, body: "ene novsh gazar" } });
  expect(bad.status()).toBe(400);
  expect((await bad.json()).error).toBe("profanity");
  expect(
    (await request.post("/api/reviews", { headers: auth, data: { ...ok, placeId: crypto.randomUUID() } })).status(),
  ).toBe(404);

  const created = await request.post("/api/reviews", { headers: auth, data: ok });
  expect(created.status()).toBe(201);
  const review = await created.json();
  expect(review.author).toBe("Нэргүй хэрэглэгч");

  // Нэг газарт дахин бичвэл шинэчилнэ (давхардахгүй)
  const again = await request.post("/api/reviews", { headers: auth, data: { ...ok, rating: 2 } });
  expect((await again.json()).id).toBe(review.id);

  const vote = (on: boolean) => request.post(`/api/reviews/${review.id}/vote`, { headers: auth, data: { on } });
  expect((await vote(true)).status()).toBe(200);
  expect((await (await vote(true)).json()).score).toBe(1);
  expect((await (await vote(false)).json()).score).toBe(0);
  expect((await request.post(`/api/reviews/${review.id}/vote`, { data: { on: true } })).status()).toBe(401);

  const place = await (await request.get(`/api/places/${placeId}`)).json();
  expect(place.place.rating).toEqual({ avg: 2, count: 1 });
});

test("chat API: нэвтрэлт шаардана, Gate нь NDJSON-оор хариулна", async ({ request }) => {
  expect((await request.post("/api/chat", { data: { messages: [{ role: "user", content: "hi" }] } })).status()).toBe(
    401,
  );
  const { token } = await signUp(request, "Чат");
  const res = await request.post("/api/chat", {
    headers: { authorization: `Bearer ${token}` },
    data: { messages: [{ role: "user", content: "Баярлалаа" }] },
  });
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toContain("application/x-ndjson");
  const events = (await res.text())
    .trim()
    .split("\n")
    .map((l) => JSON.parse(l));
  expect(events[0]).toEqual({ t: "meta", source: "gate", reason: "thanks" });
  expect(events.at(-1)).toEqual({ t: "done" });

  const tooLong = await request.post("/api/chat", {
    headers: { authorization: `Bearer ${token}` },
    data: { messages: [{ role: "user", content: "а".repeat(3000) }] },
  });
  expect(tooLong.status()).toBe(400);
});
