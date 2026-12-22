import assert from "node:assert/strict";
import { test } from "node:test";
import { createLocalCounter } from "../src/counter.js";
import { createAuthLimits } from "../src/modules/auth/limits.js";

test("код: минутад 1, өдөрт 20 удаа; хугацаа өнгөрөхөд дахин болно", async () => {
  let now = 0;
  const limits = createAuthLimits(
    createLocalCounter(() => now),
    () => 30,
  );
  for (let i = 0; i < 20; i++) {
    assert.deepEqual(await limits.otp("a@b.mn"), { cooldown: 0, daily: 0 }, `${i + 1} дэх код`);
    assert.equal((await limits.otp("a@b.mn")).cooldown, 60);
    now += 60_000;
  }
  const blocked = await limits.otp("a@b.mn");
  assert.equal(blocked.daily, 24 * 3600 - 20 * 60);
  assert.deepEqual(await limits.otp("other@b.mn"), { cooldown: 0, daily: 0 });
  now += 24 * 3_600_000;
  assert.deepEqual(await limits.otp("a@b.mn"), { cooldown: 0, daily: 0 });
});

test("түлхүүрт email ил орохгүй", async () => {
  const keys: string[] = [];
  const limits = createAuthLimits(
    async (key) => {
      keys.push(key);
      return { count: 1, ttlMs: 1 };
    },
    () => 1,
  );
  await limits.login("a@b.mn");
  await limits.otp("a@b.mn");
  assert.equal(keys.length, 3);
  for (const key of keys) assert.ok(!key.includes("a@b.mn"), key);
});
