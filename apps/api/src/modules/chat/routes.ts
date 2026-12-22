import { PassThrough } from "node:stream";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { CHAT_MESSAGES } from "../../i18n/chat/index.js";
import { LANGS, replyLang } from "../../i18n/lang.js";
import { type AnswerDeps, answerQuestion } from "./answer.js";
import type { ChatEvent } from "./types.js";

const Body = z.object({
  messages: z
    .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().min(1).max(2000) }))
    .min(1)
    .max(12),
  location: z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) }).optional(),
  lang: z.enum(LANGS).default("mn"),
});

/**
 * POST /chat → NDJSON урсгал (мөр бүр нэг ChatEvent).
 * Chat-ын агуулгыг серверт хадгалахгүй, log-д бичихгүй (зөвхөн хариулсан эх сурвалж: gate/rules/llm).
 */
export async function chatRoutes(app: FastifyInstance, deps: AnswerDeps) {
  app.post("/chat", { preHandler: app.requireAuth, config: { rateLimit: false } }, async (req, reply) => {
    const { messages, location, lang } = Body.parse(req.body);
    const accountId = req.accountId!;
    if (!(await deps.limits.allowMessage(accountId))) return reply.code(429).send({ error: "chat_rate_limited" });
    if (messages[messages.length - 1]!.role !== "user") return reply.code(400).send({ error: "validation" });

    const out = new PassThrough();
    reply
      .header("content-type", "application/x-ndjson; charset=utf-8")
      .header("cache-control", "no-store")
      .header("x-accel-buffering", "no");
    let source = "gate";
    const emit = (e: ChatEvent) => {
      if (e.t === "meta") source = e.source;
      out.write(`${JSON.stringify(e)}\n`);
    };

    // Хариуг хүлээлгэлгүй урсгана: доорх нь reply.send(out)-той зэрэг үргэлжилнэ.
    void answerQuestion(deps, { accountId, messages, location: location ?? null, lang }, emit)
      .catch((err: unknown) => {
        req.log.error({ err: err instanceof Error ? err.name : "unknown", source }, "chat failed");
        emit({ t: "error", code: "chat_failed" });
        emit({ t: "text", v: CHAT_MESSAGES[replyLang(messages[messages.length - 1]!.content, lang)].failed });
      })
      .finally(() => {
        req.log.info({ source }, "chat answered");
        emit({ t: "done" });
        out.end();
      });
    return reply.send(out);
  });
}
