import type { FastifyInstance } from "fastify";
import "./observability/http.js"; // req.errorCode
import { ZodError } from "zod";

/** Клиентэд `{ error: code }` хэлбэрээр, `status`-тайгаар очих алдаа. Модулиуд үүнийг өргөтгөнө. */
export class HttpError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    /** 429 үед хэдэн секундийн дараа дахин оролдох (`Retry-After`). */
    public readonly retryAfterSec?: number,
  ) {
    super(code);
  }
}

/** Fastify болон plugin-ий алдаа: текст нь хувилбараас хамаарч өөрчлөгддөг тул тогтмол код руу буулгана. */
const FRAMEWORK_CODES: Record<number, string> = {
  400: "bad_request",
  413: "payload_too_large",
  415: "unsupported_media_type",
  429: "rate_limited",
};
const JSON_BODY_ERRORS = new Set(["FST_ERR_CTP_INVALID_JSON_BODY", "FST_ERR_CTP_EMPTY_JSON_BODY"]);

export function registerErrorHandler(app: FastifyInstance) {
  app.setErrorHandler((err, req, reply) => {
    if (err instanceof HttpError) {
      req.errorCode = err.code;
      if (err.retryAfterSec) reply.header("retry-after", Math.ceil(err.retryAfterSec));
      return reply.code(err.status).send({ error: err.code });
    }
    if (err instanceof ZodError) {
      req.errorCode = "validation";
      return reply.code(400).send({ error: "validation", fields: err.issues.map((i) => i.path.join(".")) });
    }
    const { statusCode, code } = err as { statusCode?: number; code?: string };
    if (statusCode && statusCode < 500) {
      const known = code && JSON_BODY_ERRORS.has(code) ? "invalid_json" : FRAMEWORK_CODES[statusCode];
      req.errorCode = known ?? "request_failed";
      return reply.code(statusCode).send({ error: req.errorCode });
    }
    req.log.error({ event: "http.request.failed", err }, "unhandled error");
    return reply.code(500).send({ error: "internal" });
  });
}
