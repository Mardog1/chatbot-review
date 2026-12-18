import { join } from "node:path";
import Fastify, { type FastifyRequest } from "fastify";
import cookie from "@fastify/cookie";
import helmet from "@fastify/helmet";
import rateLimit from "@fastify/rate-limit";
import { Redis } from "ioredis";
import { ZodError } from "zod";
import type { Config } from "./config.js";
import { createDb, migrate } from "./db.js";
import { createMailer } from "./modules/auth/mailer.js";
import { authRoutes } from "./modules/auth/routes.js";
import { AuthError, createAuthService } from "./modules/auth/service.js";
import { loadKeys, verifyAccessToken } from "./modules/auth/tokens.js";
import { usersRoutes } from "./modules/users/routes.js";
import { createUsersService } from "./modules/users/service.js";

declare module "fastify" {
  interface FastifyRequest {
    accountId?: string;
  }
  interface FastifyInstance {
    requireAuth: (req: FastifyRequest) => Promise<void>;
  }
}

export async function buildApp(config: Config) {
  const app = Fastify({
    logger: {
      level: config.LOG_LEVEL,
      // Нууц үг, token, cookie, OTP кодыг log-д хэзээ ч бичихгүй.
      redact: ["req.headers.authorization", "req.headers.cookie", 'res.headers["set-cookie"]'],
    },
    trustProxy: true,
    bodyLimit: 32 * 1024,
  });

  const db = createDb(config.DATABASE_URL);
  const redis = new Redis(config.REDIS_URL, { maxRetriesPerRequest: 2, lazyConnect: false });
  const applied = await migrate(db, join(import.meta.dirname, "..", "migrations"));
  if (applied.length) app.log.info({ applied }, "migrations applied");

  const { keys, generated } = await loadKeys(config.JWT_PRIVATE_KEY);
  if (generated) app.log.warn("JWT_PRIVATE_KEY тохируулаагүй: түр түлхүүр үүсгэлээ (зөвхөн local/dev).");

  await app.register(helmet, { contentSecurityPolicy: false });
  await app.register(cookie);
  await app.register(rateLimit, { global: true, max: config.RATE_LIMIT_GLOBAL_PER_MIN, timeWindow: "1 minute", redis });

  app.decorate("requireAuth", async (req: FastifyRequest) => {
    const header = req.headers.authorization;
    if (!header?.startsWith("Bearer ")) throw new AuthError(401, "unauthorized");
    try {
      req.accountId = await verifyAccessToken(keys, config.JWT_ISSUER, header.slice(7));
    } catch {
      throw new AuthError(401, "unauthorized");
    }
  });

  app.setErrorHandler((err, req, reply) => {
    if (err instanceof AuthError) return reply.code(err.status).send({ error: err.code });
    if (err instanceof ZodError) {
      return reply.code(400).send({ error: "validation", fields: err.issues.map((i) => i.path.join(".")) });
    }
    const status = (err as { statusCode?: number }).statusCode;
    if (status && status < 500) return reply.code(status).send({ error: (err as Error).message });
    req.log.error(err);
    return reply.code(500).send({ error: "internal" });
  });

  const users = createUsersService(db);
  const auth = createAuthService({
    db,
    mailer: createMailer(config.SMTP_HOST, config.SMTP_PORT, config.MAIL_FROM),
    otpPepper: config.OTP_PEPPER,
    refreshTtlDays: config.REFRESH_TOKEN_TTL_DAYS,
    profiles: users,
  });

  app.get("/healthz", { config: { rateLimit: false } }, async () => ({ status: "ok" }));
  app.get("/readyz", { config: { rateLimit: false } }, async (_req, reply) => {
    try {
      await db.query("SELECT 1");
      await redis.ping();
      return { status: "ready" };
    } catch {
      return reply.code(503).send({ status: "not_ready" });
    }
  });

  await app.register(authRoutes, {
    auth,
    keys,
    issuer: config.JWT_ISSUER,
    accessTtlSec: config.ACCESS_TOKEN_TTL_SEC,
    refreshTtlDays: config.REFRESH_TOKEN_TTL_DAYS,
    cookieSecure: config.COOKIE_SECURE,
    authRateLimitPerMin: config.RATE_LIMIT_AUTH_PER_MIN,
  });
  await app.register(usersRoutes, { users });

  app.addHook("onClose", async () => {
    await db.end();
    redis.disconnect();
  });
  return app;
}
