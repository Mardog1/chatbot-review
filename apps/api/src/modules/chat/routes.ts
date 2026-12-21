import { PassThrough } from "node:stream";
import type { FastifyInstance } from "fastify";
import type { Redis } from "ioredis";
import { z } from "zod";
import {
  CRISIS_NUMBER,
  EMERGENCY_NUMBER,
  ER_HOSPITAL_NAMES,
  emergencyKind,
  FIRE_NUMBER,
  NOT_ER_PLACE,
} from "../../lexicon/emergency.js";
import { categoryHits, refersToContext } from "../../lexicon/intents.js";
import { words } from "../../lexicon/normalize.js";
import type { OnInterest } from "../users/types.js";
import type { Assistant } from "./assistant.js";
import { gate, MAX_MESSAGE_CHARS } from "./gate.js";
import { handleLocation, TYPE_LOCATION_HINT } from "./location.js";
import { answerProductByRules, detectProductIntent } from "./products.js";
import { answerByRules, NO_LLM_FALLBACK } from "./rules.js";
import type { Triage } from "./triage.js";
import type { ChatEvent, ResolveArea, SearchPlaces, SearchProducts } from "./types.js";

// Улаанбаатар, Сүхбаатарын талбай: хэрэглэгч байршлаа өгөөгүй үед.
export const UB_CENTER = { lat: 47.9186, lng: 106.9177 };

const Body = z.object({
  messages: z
    .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().min(1).max(2000) }))
    .min(1)
    .max(12),
  location: z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) }).optional(),
});

interface Opts {
  redis: Redis;
  search: SearchPlaces;
  resolveArea: ResolveArea;
  searchProducts: SearchProducts;
  assistant: Assistant | null;
  /** Яаралтай тусламжийн AI давхар шалгалт (Claude түлхүүр байвал). */
  triage?: Triage | null;
  perMinute: number;
  llmPerDay: number;
  /** Асуултаас таньсан ангиллыг (текстгүй) хэрэглэгчийн сонирхлын дохио болгоно. */
  onInterest?: OnInterest;
}

/**
 * POST /chat → NDJSON урсгал (мөр бүр нэг ChatEvent).
 * Chat-ын агуулгыг серверт хадгалахгүй, log-д бичихгүй (зөвхөн хариулсан эх сурвалж: gate/rules/llm).
 */
export async function chatRoutes(app: FastifyInstance, opts: Opts) {
  app.post("/chat", { preHandler: app.requireAuth, config: { rateLimit: false } }, async (req, reply) => {
    const body = Body.parse(req.body);
    const accountId = req.accountId!;

    // Хэрэглэгч тус бүрийн хурдны хязгаар (Redis).
    const minuteKey = `chat:rl:${accountId}:${Math.floor(Date.now() / 60_000)}`;
    const n = await opts.redis.incr(minuteKey);
    if (n === 1) await opts.redis.expire(minuteKey, 70);
    if (n > opts.perMinute) return reply.code(429).send({ error: "chat_rate_limited" });

    const last = body.messages[body.messages.length - 1]!;
    if (last.role !== "user") return reply.code(400).send({ error: "validation" });
    // Газрын өгөгдөл одоогоор зөвхөн Улаанбаатарт. Хотоос гадуурх байршилд хотын төвөөр хайж, хэлнэ.
    const inUb = (l: { lat: number; lng: number }) =>
      l.lat >= 47.5 && l.lat <= 48.3 && l.lng >= 106.4 && l.lng <= 107.6;
    const outside = body.location != null && !inUb(body.location);
    const location = body.location && !outside ? body.location : UB_CENTER;

    const out = new PassThrough();
    reply
      .header("content-type", "application/x-ndjson; charset=utf-8")
      .header("cache-control", "no-store")
      .header("x-accel-buffering", "no");
    const emit = (e: ChatEvent) => out.write(`${JSON.stringify(e)}\n`);

    (async () => {
      let source = "gate";
      try {
        if (last.content.length > MAX_MESSAGE_CHARS) {
          emit({ t: "meta", source: "gate", reason: "too_long" });
          emit({ t: "text", v: `Мессеж хэт урт байна. ${MAX_MESSAGE_CHARS} тэмдэгтээс богино бичнэ үү.` });
          return;
        }
        // Яаралтай эсэх: эхлээд үгийн жагсаалт, таараагүй бол AI давхар шалгалт (эзэмшигч 2026-12-21).
        const urgent = emergencyKind(last.content) ?? (opts.triage ? await opts.triage(last.content) : null);
        const g = gate(last.content);
        // "103" гэх мэт богино яаралтай мессежийг gate (жижиг яриа, утгагүй текст) хаахгүй.
        if (g.kind === "reply" && !urgent) {
          emit({ t: "meta", source: "gate", reason: g.reason });
          emit({ t: "text", v: g.text });
          return;
        }
        const tagged = (e: ChatEvent) => {
          if (e.t === "meta") source = e.source;
          emit(e);
        };
        // Яаралтай тусламж: Claude, бусад дүрмээс өмнө (эзэмшигч 2026-12-21). Төрлөөр нь өөр хариу.
        if (urgent) {
          source = "rules";
          emit({ t: "meta", source: "rules", reason: urgent === "medical" ? "emergency" : `emergency_${urgent}` });
          if (urgent === "crisis") {
            // Амиа хорлох бодол: газрын жагсаалт биш, тайван дэмжих хариу ба мэргэжлийн утас.
            emit({
              t: "text",
              v: `Танд одоо их хэцүү байгаа юм шиг байна, та ганцаараа биш. Сэтгэл зүйчтэй ярих бол ${CRISIS_NUMBER} утсаар 24 цагийн турш холбогдож болно. Яг одоо өөртөө хор хүргэх аюултай байвал ${EMERGENCY_NUMBER} руу залгаарай. Итгэдэг хүндээ хэлж, хажуудаа байлгаарай.`,
            });
            emit({ t: "emergency", number: CRISIS_NUMBER });
            emit({ t: "emergency", number: EMERGENCY_NUMBER });
            return;
          }
          if (urgent === "fire") {
            emit({
              t: "text",
              v: `🔥 Гал гарсан бол ${FIRE_NUMBER} руу шууд залгаж, бүх хүнийг гаргаад өөрөө аюулгүй газар гараарай. Хүн гэмтсэн бол ${EMERGENCY_NUMBER} руу залгана уу.`,
            });
            emit({ t: "emergency", number: FIRE_NUMBER });
            emit({ t: "emergency", number: EMERGENCY_NUMBER });
            return;
          }
          emit({
            t: "text",
            v: `🚑 Яаралтай тусламж хэрэгтэй бол ${EMERGENCY_NUMBER} руу шууд залгаарай (түргэн тусламж, үнэгүй). Амь насанд аюултай бол хүлээлгүй залгана уу.`,
          });
          emit({ t: "emergency", number: EMERGENCY_NUMBER });
          // Эхлээд яаралтай тусламжийн тасагтай томоохон эмнэлэг (нэрээр), олдохгүй бол шүд, гоо сайхан, нүд г.м.-ийг хассан эмнэлэг.
          const er = (xs: Awaited<ReturnType<typeof opts.search>>) =>
            xs.filter((p) => !NOT_ER_PLACE.test(p.name)).slice(0, 3);
          let items = er(
            await opts.search({
              location,
              category: "health",
              subtype: { kinds: [], names: ER_HOSPITAL_NAMES },
              sort: "distance",
              limit: 15,
            }),
          );
          // Яаралтай тасагтай эсэхийг хэн ч баталгаажуулаагүй тул "яаралтай тусламжтай" гэж бүү хэл.
          let label = `Ойрхон томоохон эмнэлэг (яаралтай тасагтай эсэхийг ${EMERGENCY_NUMBER}-аас лавлаарай):`;
          if (!items.length) {
            items = er(
              await opts.search({
                location,
                category: "health",
                subtype: { kinds: ["hospital"], names: ["эмнэлэг", "hospital"] },
                sort: "distance",
                limit: 20,
              }),
            );
            label = `Ойрхон эмнэлэг (яаралтай тусламж үзүүлдэг эсэхийг ${EMERGENCY_NUMBER}-аас лавлаарай):`;
          }
          if (items.length) {
            emit({ t: "text", v: label });
            emit({ t: "places", items });
          }
          return;
        }
        // Бараа бүтээгдэхүүн: байршил, газрын дүрмийг алгасна ("гоо сайхны бараа" ≠ гоо сайхны дэлгүүр).
        const product = detectProductIntent(last.content);
        // Зөвхөн ангиллын нэр дамжина; chat-ын текст хадгалагдахгүй (decision 0007, 0017).
        const topics = product ? [`product:${product.category}`] : [...categoryHits(last.content)];
        if (topics.length) void opts.onInterest?.(accountId, topics, "chat").catch(() => {});
        if (
          product &&
          (await answerProductByRules(product, { searchProducts: opts.searchProducts, llm: !!opts.assistant }, tagged))
        )
          return;
        // "1-р хороололд байна", "байршил буруу" гэх мэт: дүрмээр, token-гүй.
        if (
          !product &&
          (await handleLocation(
            body.messages,
            location,
            { resolveArea: opts.resolveArea, search: opts.search },
            (e) => {
              if (e.t === "meta") source = e.source;
              emit(e);
            },
          ))
        )
          return;
        if (outside && !product)
          emit({
            t: "text",
            v: "Та Улаанбаатараас гадна байгаа бололтой. Одоогоор зөвхөн Улаанбаатарын газрууд байгаа тул хотын төвөөс хайлаа.\n\n",
          });
        // Богино, тодорхой асуултыг дүрмээр (хурдан, token-гүй); бусдыг Claude-ээр.
        const short = words(last.content).length <= 8;
        // "тэр кино юуны тухай вэ": өмнөх ярианы үргэлжлэл, газрын жагсаалт биш.
        const followUpQ = !!opts.assistant && body.messages.length > 1 && refersToContext(last.content);
        // Хоёр өөр ангиллын үгтэй асуулт ("gym-ийн supplement зардаг газар") олон утгатай тул Claude-ээр.
        const mixed = !!opts.assistant && categoryHits(last.content).size > 1;
        if (!product && !followUpQ && !mixed && (short || !opts.assistant)) {
          const handled = await answerByRules(last.content, location, opts.search, (e) => {
            if (source !== "rules") {
              source = "rules";
              emit({ t: "meta", source: "rules" });
            }
            emit(e);
          });
          if (handled) {
            const hinted = body.messages.some(
              (m) => m.role === "assistant" && m.content.includes("💡 Хаана байгаагаа"),
            );
            if (!body.location && !hinted) emit({ t: "text", v: TYPE_LOCATION_HINT });
            return;
          }
        }
        if (!opts.assistant) {
          source = "rules";
          emit({ t: "meta", source: "rules", reason: "no_llm" });
          emit({ t: "text", v: NO_LLM_FALLBACK });
          return;
        }
        const dayKey = `chat:llm:${accountId}:${new Date().toISOString().slice(0, 10)}`;
        const used = await opts.redis.incr(dayKey);
        if (used === 1) await opts.redis.expire(dayKey, 26 * 3600);
        if (used > opts.llmPerDay) {
          emit({ t: "meta", source: "gate", reason: "llm_daily_limit" });
          emit({
            t: "text",
            v: "Өнөөдрийн ухаалаг хариултын хязгаар дууслаа. Ойрхон газрын энгийн асуултад хариулсаар байна.",
          });
          return;
        }
        source = "llm";
        emit({ t: "meta", source: "llm" });
        // Claude-д түүх хэрэглэгчийн мессежээр эхлэх ёстой (chat-ын анхны байршлын асуултыг хасна).
        const recent = body.messages.slice(-10);
        while (recent.length && recent[0]!.role === "assistant") recent.shift();
        const history = recent.map((m) => ({ role: m.role, content: m.content.slice(0, MAX_MESSAGE_CHARS) }));
        await opts.assistant(history, location, { search: opts.search, searchProducts: opts.searchProducts }, emit);
        if (product) emit({ t: "product_review", category: product.category });
      } catch (err) {
        req.log.error({ err: (err as Error).name, source }, "chat failed");
        emit({ t: "error", code: "chat_failed" });
        emit({ t: "text", v: "Уучлаарай, алдаа гарлаа. Дахин оролдоно уу." });
      } finally {
        req.log.info({ source }, "chat answered");
        emit({ t: "done" });
        out.end();
      }
    })();

    return reply.send(out);
  });
}
