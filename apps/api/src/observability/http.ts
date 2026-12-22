import { randomUUID } from "node:crypto";
import type { IncomingMessage } from "node:http";
import type { FastifyInstance } from "fastify";
import { requestContext } from "./logger.js";
import type { Metrics } from "./metrics.js";

declare module "fastify" {
  interface FastifyRequest {
    /** Клиентэд буцаасан алдааны код (error handler тавина). */
    errorCode?: string;
  }
}

const REQUEST_ID = /^[\w-]{8,64}$/;

/** Өөр service-ээс ирсэн x-request-id-г үргэлжлүүлнэ, үгүй бол шинээр үүсгэнэ. */
export function requestId(req: IncomingMessage): string {
  const given = req.headers["x-request-id"];
  return typeof given === "string" && REQUEST_ID.test(given) ? given : randomUUID();
}

function levelFor(status: number): "error" | "warn" | "info" {
  if (status >= 500) return "error";
  // 401, 404, 400 нь энгийн үзэгдэл; 403, 429 нь халдлага эсвэл буруу хязгаарын шинж.
  return status === 403 || status === 429 ? "warn" : "info";
}

/**
 * Хүсэлт бүрт нэг log мөр, нэг metric. URL-ийг биш route-ийн загварыг (`/places/:id`) бичнэ:
 * query-д байршил, хайлтын үг байдаг. IP, user-agent, хэрэглэгчийн id бичихгүй.
 */
export function registerHttpObservability(app: FastifyInstance, metrics: Metrics) {
  app.addHook("onRequest", (req, reply, done) => {
    reply.header("x-request-id", req.id);
    requestContext.run({ request_id: req.id }, done);
  });
  // Body уншихад async context алдагддаг тул handler-ийн өмнө дахин тавина.
  app.addHook("preValidation", (req, _reply, done) => {
    requestContext.run({ request_id: req.id }, done);
  });
  app.addHook("onResponse", async (req, reply) => {
    const route = req.routeOptions.url ?? "unmatched";
    if (route === "/healthz" || route === "/readyz") return;
    const { method } = req;
    const status = reply.statusCode;
    metrics.http.observe({ method, route, status }, reply.elapsedTime / 1000);
    app.log[levelFor(status)](
      {
        event: "http.request.completed",
        request_id: req.id,
        method,
        route,
        status,
        duration_ms: Math.round(reply.elapsedTime),
        ...(req.errorCode && { error_code: req.errorCode }),
      },
      "request completed",
    );
  });
}
