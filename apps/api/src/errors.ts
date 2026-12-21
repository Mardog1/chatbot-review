import type { FastifyInstance } from "fastify";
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
    if (err instanceof HttpError) return reply.code(err.status).send({ error: err.code });
    if (err instanceof ZodError) {
      return reply.code(400).send({ error: "validation", fields: err.issues.map((i) => i.path.join(".")) });
    }
    const { statusCode, message } = err as { statusCode?: number; message: string };
    if (statusCode && statusCode < 500) return reply.code(statusCode).send({ error: message });
    req.log.error(err);
    return reply.code(500).send({ error: "internal" });
  });
}
