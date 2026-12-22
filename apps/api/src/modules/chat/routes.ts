import { PassThrough } from "node:stream";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { HttpError } from "../../errors.js";
import { CHAT_MESSAGES } from "../../i18n/chat/index.js";
import { LANGS, replyLang } from "../../i18n/lang.js";
import type { Metrics } from "../../observability/metrics.js";
import { serializeError } from "../../observability/scrub.js";
import { type AnswerDeps, answerQuestion } from "./answer.js";
import type { ChatEvent } from "./types.js";

/** 12 мессеж × 2000 тэмдэгт × 3 байт (япон, хятад, солонгос; кирилл 2) багтана. */
const BODY_LIMIT = 96 * 1024;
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
export async function chatRoutes(app: FastifyInstance, deps: AnswerDeps & { metrics: Metrics }) {
  const route = { preHandler: app.requireAuth, bodyLimit: BODY_LIMIT, config: { rateLimit: false as const } };
  app.post("/chat", route, async (req, reply) => {
    const { messages, location, lang } = Body.parse(req.body);
    const accountId = req.accountId!;
    if (!(await deps.limits.allowMessage(accountId))) throw new HttpError(429, "chat_rate_limited", 60);
    if (messages[messages.length - 1]!.role !== "user") return reply.code(400).send({ error: "validation" });

    const out = new PassThrough();
    reply
      .header("content-type", "application/x-ndjson; charset=utf-8")
      .header("cache-control", "no-store")
      .header("x-accel-buffering", "no");
    const left = new AbortController();
    reply.raw.once("close", () => {
      if (!reply.raw.writableFinished) left.abort();
    });
    const started = performance.now();
    let source = "gate";
    let reason: string | undefined;
    let outcome: "ok" | "error" | "cancelled" = "ok";
    let firstTextMs: number | undefined;
    const emit = (e: ChatEvent) => {
      if (left.signal.aborted) return;
      if (e.t === "meta") ({ source, reason } = e);
      if (e.t === "text" && firstTextMs === undefined) {
        firstTextMs = Math.round(performance.now() - started);
        deps.metrics.chatFirstText.observe({ source }, firstTextMs / 1000);
      }
      out.write(`${JSON.stringify(e)}\n`);
    };

    // Хариуг хүлээлгэлгүй урсгана: доорх нь reply.send(out)-той зэрэг үргэлжилнэ.
    void answerQuestion(deps, { accountId, messages, location: location ?? null, lang, signal: left.signal }, emit)
      .catch((err: unknown) => {
        if (left.signal.aborted) {
          outcome = "cancelled";
          return;
        }
        outcome = "error";
        // Алдааны текст, stack-гүй: Claude-ийн алдаанд хүсэлтийн агуулга орж болзошгүй.
        const { type, status, code } = serializeError(err);
        req.log.error({ event: "chat.failed", source, error_type: type, status, code }, "chat failed");
        emit({ t: "error", code: "chat_failed" });
        emit({ t: "text", v: CHAT_MESSAGES[replyLang(messages[messages.length - 1]!.content, lang)].failed });
      })
      .finally(() => {
        deps.metrics.chatAnswers.inc({ source, outcome });
        const duration_ms = Math.round(performance.now() - started);
        req.log.info(
          { event: "chat.answered", source, reason, outcome, first_text_ms: firstTextMs, duration_ms },
          "chat answered",
        );
        emit({ t: "done" });
        out.end();
      });
    return reply.send(out);
  });
}
