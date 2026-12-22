import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { test } from "node:test";
import { type Db, withTransaction } from "../src/db.js";

test("transaction дундуур холболт тасрахад процесс унахгүй, эвдэрсэн холболт pool руу буцахгүй", async () => {
  const lost = new Error("terminating connection due to idle-in-transaction timeout");
  let released: unknown = "not released";
  const client = Object.assign(new EventEmitter(), {
    query: async () => ({ rows: [] }),
    release: (err?: unknown) => {
      released = err;
    },
  });
  const db = { connect: async () => client } as unknown as Db;
  await withTransaction(db, async () => {
    client.emit("error", lost); // listener-гүй бол энд шидэгдэж, бодит pool дээр процессыг унагана
  });
  assert.equal(released, lost);
  assert.equal(client.listenerCount("error"), 0);
});
