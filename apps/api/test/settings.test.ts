import assert from "node:assert/strict";
import { test } from "node:test";
import type { Queryable } from "../src/db.js";
import { DYNAMIC, parseSetting } from "../src/settings/definitions.js";
import { createSettings } from "../src/settings/store.js";

const DEFAULTS = DYNAMIC.parse({
  LOG_LEVEL: "info",
  RATE_LIMIT_GLOBAL_PER_MIN: 120,
  RATE_LIMIT_AUTH_PER_MIN: 10,
  LOGIN_PER_ACCOUNT_15MIN: 30,
  WRITES_PER_10MIN: 120,
  CHAT_PER_MIN: 20,
  CHAT_LLM_PER_DAY: 100,
  CHAT_LLM_ENABLED: true,
  CLAUDE_MODEL: "claude-haiku-5-5",
  MAP_PROVIDER: "osm",
});

function setup() {
  let rows: { key: string; value: string }[] | Error = [];
  const events: string[] = [];
  const db = {
    query: async () => {
      if (rows instanceof Error) throw rows;
      return { rows };
    },
  } as unknown as Queryable;
  const settings = createSettings(db, "api", DEFAULTS, {
    changed: (c) => events.push(...c.map((x) => `${x.key}=${x.to}`)),
    invalid: (key) => events.push(`invalid:${key}`),
    failed: () => events.push("failed"),
  });
  return {
    settings,
    events,
    set: (r: typeof rows) => {
      rows = r;
    },
  };
}

test("parseSetting: төрөл, хязгаар шалгана", () => {
  assert.equal(parseSetting("CHAT_PER_MIN", "30"), 30);
  assert.equal(parseSetting("CHAT_LLM_ENABLED", "false"), false);
  for (const bad of ["0", "abc", "1.5", ""]) assert.equal(parseSetting("CHAT_PER_MIN", bad), null, bad);
  assert.equal(parseSetting("CHAT_LLM_ENABLED", "no"), null);
  assert.equal(parseSetting("LOG_LEVEL", "verbose"), null);
  assert.equal(parseSetting("CLAUDE_MODEL", "gpt-4"), null);
});

test("settings: баазын утга үйлчилж, устгахад анхдагч руу буцна", async () => {
  const { settings, events, set } = setup();
  set([{ key: "CHAT_PER_MIN", value: "30" }]);
  await settings.refresh();
  assert.equal(settings.current.CHAT_PER_MIN, 30);
  await settings.refresh(); // өөрчлөлтгүй бол дахин мэдэгдэхгүй
  set([]);
  await settings.refresh();
  assert.equal(settings.current.CHAT_PER_MIN, 20);
  assert.deepEqual(events, ["CHAT_PER_MIN=30", "CHAT_PER_MIN=20"]);
});

test("settings: буруу утгыг алгасаж, бааз унавал сүүлийн утгаар үргэлжилнэ", async () => {
  const { settings, events, set } = setup();
  set([
    { key: "CHAT_PER_MIN", value: "-5" },
    { key: "ANTHROPIC_API_KEY", value: "x" },
    { key: "LOG_LEVEL", value: "debug" },
  ]);
  await settings.refresh();
  assert.equal(settings.current.CHAT_PER_MIN, 20);
  assert.equal(settings.current.LOG_LEVEL, "debug");
  set(new Error("down"));
  await settings.refresh();
  await settings.refresh();
  assert.equal(settings.current.LOG_LEVEL, "debug");
  assert.deepEqual(events, ["invalid:CHAT_PER_MIN", "invalid:ANTHROPIC_API_KEY", "LOG_LEVEL=debug", "failed"]);
});
