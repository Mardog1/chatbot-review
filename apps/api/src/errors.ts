import type { FastifyInstance } from "fastify";
import "./observability/http.js"; // req.errorCode
import { ZodError } from "zod";

/** Клиентэд `{ error: code }` хэлбэрээр, `status`-тайгаар очих алдаа. Модулиуд үүнийг өргөтгөнө. */
export class HttpError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
  ) {
    super(code);
  }
}

export function registerErrorHandler(app: FastifyInstance) {
  app.setErrorHandler((err, req, reply) => {
    if (err instanceof HttpError) {
      req.errorCode = err.code;
      return reply.code(err.status).send({ error: err.code });
    }
    if (err instanceof ZodError) {
      req.errorCode = "validation";
      return reply.code(400).send({ error: "validation", fields: err.issues.map((i) => i.path.join(".")) });
    }
    const { statusCode, message } = err as { statusCode?: number; message: string };
    if (statusCode && statusCode < 500) return reply.code(statusCode).send({ error: message });
    req.log.error({ event: "http.request.failed", err }, "unhandled error");
    return reply.code(500).send({ error: "internal" });
  });
}
