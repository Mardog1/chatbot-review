import assert from "node:assert/strict";
import { test } from "node:test";
import { createHitCounter, createLocalCounter } from "../src/counter.js";

test("local counter: цонх дуустал тоолж, дараа нь шинээр эхэлнэ", async () => {
  let now = 0;
  const hit = createLocalCounter(() => now);
  assert.deepEqual(await hit("a", 1000), { count: 1, ttlMs: 1000 });
  now = 400;
  assert.deepEqual(await hit("a", 1000), { count: 2, ttlMs: 600 });
  assert.equal((await hit("b", 1000)).count, 1);
  now = 1000;
  assert.equal((await hit("a", 1000)).count, 1);
});

test("hit counter: Redis унавал алдаа шидэхгүй, санах ойд тоолсоор байна", async () => {
  const redis = { status: "ready", eval: async () => [7, 500] as unknown };
  const hit = createHitCounter(redis as never);
  assert.deepEqual(await hit("a", 1000), { count: 7, ttlMs: 500 });
  redis.eval = async () => {
    throw new Error("timeout");
  };
  assert.equal((await hit("a", 1000)).count, 1);
  redis.status = "reconnecting";
  assert.equal((await hit("a", 1000)).count, 2);
});
