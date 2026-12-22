import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { test } from "node:test";
import Fastify from "fastify";
import { createAssistant } from "../src/modules/chat/assistant.js";
import { chatRoutes } from "../src/modules/chat/routes.js";

const WAIT = { timeout: 10_000 };

test("хэрэглэгч гарахад Claude руу илгээсэн хүсэлт таслагдана", WAIT, async () => {
  // Хуурамч Claude API: эхний үгийг илгээгээд дуусгахгүй хүлээнэ.
  const claude = createServer((_req, res) => {
    const send = (type: string, data: object) =>
      res.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`);
    res.writeHead(200, { "content-type": "text/event-stream" });
    const usage = { input_tokens: 50, output_tokens: 1 };
    send("message_start", {
      message: { id: "m", type: "message", role: "assistant", model: "x", content: [], stop_reason: null, usage },
    });
    send("content_block_start", { index: 0, content_block: { type: "text", text: "" } });
    send("content_block_delta", { index: 0, delta: { type: "text_delta", text: "Сайн" } });
    res.on("close", () => claude.emit("cut"));
  });
  await once(claude.listen(0, "127.0.0.1"), "listening");
  process.env.ANTHROPIC_BASE_URL = `http://127.0.0.1:${(claude.address() as AddressInfo).port}`;

  const calls: { outcome: string; usage?: { input_tokens: number } }[] = [];
  const outcomes: string[] = [];
  const app = Fastify({ forceCloseConnections: true }); // fetch-ийн нээлттэй үлдээсэн холболтыг хүлээхгүй
  app.decorate("requireAuth", async (req) => {
    req.accountId = "a";
  });
  app.decorate("optionalAuth", async () => {});
  await app.register(chatRoutes, {
    search: async () => [],
    resolveArea: async () => null,
    searchProducts: async () => [],
    assistant: createAssistant({ apiKey: "test", model: () => "claude-test", onCall: (c) => calls.push(c) }),
    triage: null,
    limits: { allowMessage: async () => true, allowLlm: async () => true },
    onInterest: () => {},
    metrics: {
      chatFirstText: { observe: () => {} },
      chatAnswers: { inc: (l: { outcome: string }) => outcomes.push(l.outcome) },
    } as never,
  });
  const base = await app.listen({ port: 0, host: "127.0.0.1" });
  try {
    const cut = once(claude, "cut");
    const browser = new AbortController();
    const res = await fetch(`${base}/chat`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ messages: [{ role: "user", content: "Чингис хааны түүхийг дэлгэрэнгүй ярьж өгөөч" }] }),
      signal: browser.signal,
    });
    const reader = res.body!.getReader();
    let seen = "";
    while (!seen.includes("Сайн")) seen += new TextDecoder().decode((await reader.read()).value);
    browser.abort();
    await cut;
    while (!outcomes.length) await new Promise((r) => setTimeout(r, 10));
    assert.deepEqual(outcomes, ["cancelled"]);
    assert.equal(calls[0]?.outcome, "cancelled");
    assert.equal(calls[0]?.usage?.input_tokens, 50);
  } finally {
    delete process.env.ANTHROPIC_BASE_URL;
    await app.close();
    claude.closeAllConnections();
    claude.close();
  }
});
