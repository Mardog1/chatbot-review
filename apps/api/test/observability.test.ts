import assert from "node:assert/strict";
import { Writable } from "node:stream";
import { test } from "node:test";
import { pino } from "pino";
import { loggerOptions, requestContext } from "../src/observability/logger.js";
import { scrub, serializeError } from "../src/observability/scrub.js";

function capture() {
  const lines: Record<string, unknown>[] = [];
  const out = new Writable({
    write(chunk, _enc, done) {
      lines.push(JSON.parse(String(chunk)));
      done();
    },
  });
  return { lines, log: pino(loggerOptions({ service: "api", env: "test", version: "1" }, "info"), out) };
}

test("scrub: хувийн мэдээллийг далдална, энгийн текстийг хэвээр үлдээнэ", () => {
  assert.equal(scrub("mail to bat.dorj+1@example.mn failed"), "mail to [email] failed");
  assert.equal(scrub("postgres://user:pass@db:5432/x"), "postgres://[redacted]@db:5432/x");
  assert.equal(scrub("Bearer eyJhbGciOi.eyJzdWIi.sig-1"), "Bearer [token]");
  assert.equal(scrub("key sk-ant-api03-abcdef"), "key [key]");
  assert.equal(scrub("near 47.91853,106.91763"), "near [coord],[coord]");
  assert.equal(scrub("утас 99112233"), "утас [phone]");
  for (const ok of ["/places/:id", "2026-12-22T01:02:03.123Z", "chat answered", "b3b7c1d2-99112233-aa"])
    assert.equal(scrub(ok), ok);
});

test("serializeError: PostgreSQL-ийн detail болон хэрэглэгчийн утга гарахгүй", () => {
  const dup = Object.assign(new Error('duplicate key value violates unique constraint "accounts_email_key"'), {
    code: "23505",
    detail: "Key (email)=(bat@example.mn) already exists.",
    constraint: "accounts_email_key",
  });
  const out = serializeError(dup);
  assert.equal(out.constraint, "accounts_email_key");
  assert.ok(!JSON.stringify(out).includes("bat@"));

  const bad = Object.assign(new Error('invalid input syntax for type uuid: "нууц текст"'), { code: "22P02" });
  assert.ok(!JSON.stringify(serializeError(bad)).includes("нууц"));
});

test("log: мөр бүр стандарт талбартай, request_id автоматаар", () => {
  const { lines, log } = capture();
  requestContext.run({ request_id: "req-12345678" }, () => log.info({ event: "chat.answered" }, "chat answered"));
  log.error(new Error("smtp refused bat@example.mn"));
  log.warn("plain text");
  const [first, second, third] = lines;
  for (const l of lines)
    for (const field of ["time", "level", "service", "env", "version", "event", "msg"]) assert.ok(field in l, field);
  assert.equal(first?.level, "info");
  assert.equal(first?.request_id, "req-12345678");
  assert.equal(second?.request_id, undefined);
  assert.ok(!JSON.stringify(second).includes("bat@"));
  assert.equal((second?.err as { type: string } | undefined)?.type, "Error");
  assert.equal(third?.event, "app.message");
  assert.equal(third?.msg, "plain text");
});
