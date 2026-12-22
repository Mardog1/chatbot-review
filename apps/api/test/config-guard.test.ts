import assert from "node:assert/strict";
import { test } from "node:test";
import { loadConfig } from "../src/config.js";

const base = { DATABASE_URL: "postgres://x", REDIS_URL: "redis://x", OTP_PEPPER: "local-dev-pepper-change-me" };
const safe = {
  ...base,
  APP_ENV: "production",
  OTP_PEPPER: "a-long-random-production-secret",
  JWT_PRIVATE_KEY: "pem",
  COOKIE_SECURE: "true",
};

test("local, e2e орчинд хөгжүүлэлтийн анхдагч утгаар асна", () => {
  for (const APP_ENV of [undefined, "local", "dev", "e2e"])
    assert.ok(loadConfig({ ...base, APP_ENV, COOKIE_SECURE: "false", E2E_SEED: "true" }));
});

test("бусад орчинд аюултай анхдагч утгатай бол асахгүй, аль талбар болохыг хэлнэ", () => {
  assert.ok(loadConfig(safe));
  const unsafe: Record<string, string> = {
    OTP_PEPPER: "local-dev-pepper-change-me",
    JWT_PRIVATE_KEY: "",
    COOKIE_SECURE: "false",
    E2E_SEED: "true",
  };
  for (const APP_ENV of ["production", "staging"])
    for (const [key, value] of Object.entries(unsafe))
      assert.throws(() => loadConfig({ ...safe, APP_ENV, [key]: value }), new RegExp(key));
  // .env.example-ийн жишээ утга ч нууц биш.
  assert.throws(() => loadConfig({ ...safe, OTP_PEPPER: "change-me-to-a-long-random-string" }), /OTP_PEPPER/);
});
