import { join } from "node:path";
import cookie from "@fastify/cookie";
import helmet from "@fastify/helmet";
import rateLimit from "@fastify/rate-limit";
import Fastify from "fastify";
import { Redis } from "ioredis";
import type { Config } from "./config.js";
import { createDb, migrate } from "./db.js";
import { registerErrorHandler } from "./errors.js";
import type { ProductCategory } from "./lexicon/products.js";
import { registerAuthGuards } from "./modules/auth/guards.js";
import { createMailer } from "./modules/auth/mailer.js";
import { authRoutes } from "./modules/auth/routes.js";
import { createAuthService } from "./modules/auth/service.js";
import { loadKeys } from "./modules/auth/tokens.js";
import { catalogRoutes } from "./modules/catalog/routes.js";
import { createCatalogService } from "./modules/catalog/service.js";
import { createAssistant } from "./modules/chat/assistant.js";
import { createChatLimits } from "./modules/chat/limits.js";
import { chatRoutes } from "./modules/chat/routes.js";
import { createPlaceSearch, createProductSearch } from "./modules/chat/search.js";
import { createTriage, fakeTriage } from "./modules/chat/triage.js";
import { communityRoutes } from "./modules/community/routes.js";
import { createCommunityService } from "./modules/community/service.js";
import { createAreasService } from "./modules/places/areas.js";
import { createNameSearch } from "./modules/places/name-search.js";
import { placesRoutes } from "./modules/places/routes.js";
import { createPlacesService } from "./modules/places/service.js";
import { createPlaceStatusService } from "./modules/places/status-service.js";
import { reviewsRoutes } from "./modules/reviews/routes.js";
import { createReviewsService } from "./modules/reviews/service.js";
import { systemRoutes } from "./modules/system/routes.js";
import { createInterestsService } from "./modules/users/interests.js";
import { usersRoutes } from "./modules/users/routes.js";
import { createUsersService } from "./modules/users/service.js";
import type { OnInterest } from "./modules/users/types.js";

/** Бүх модулийг угсарна. Модулиуд бие биеэ зөвхөн энд дамжуулсан interface-ээр хардаг (AGENTS.md). */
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

  // --- Дэд бүтэц ---
  const db = createDb(config.DATABASE_URL);
  const redis = new Redis(config.REDIS_URL, { maxRetriesPerRequest: 2, lazyConnect: false });
  // Чөлөөт холболт тасрахад (бааз, Redis дахин асах) listener байхгүй бол бүх процесс унана.
  db.on("error", (err) => app.log.error({ err: err.message }, "postgres connection lost"));
  redis.on("error", (err) => app.log.error({ err: err.message }, "redis connection error"));
  const applied = await migrate(db, join(import.meta.dirname, "..", "migrations"));
  if (applied.length) app.log.info({ applied }, "migrations applied");
  const { keys, generated } = await loadKeys(config.JWT_PRIVATE_KEY);
  if (generated) app.log.warn("JWT_PRIVATE_KEY тохируулаагүй: түр түлхүүр үүсгэлээ (зөвхөн local/dev).");

  await app.register(helmet, { contentSecurityPolicy: false });
  await app.register(cookie);
  await app.register(rateLimit, {
    global: true,
    max: config.RATE_LIMIT_GLOBAL_PER_MIN,
    timeWindow: "1 minute",
    redis,
  });
  registerAuthGuards(app, keys, config.JWT_ISSUER);
  registerErrorHandler(app);

  // --- Service-үүд ---
  const users = createUsersService(db);
  const interests = createInterestsService(db);
  const places = createPlacesService(db);
  const placeNames = createNameSearch(db);
  const areas = createAreasService(db);
  const catalog = createCatalogService(db);
  const displayName = async (id: string) => (await users.getMe(id))?.displayName ?? null;
  const reviews = createReviewsService(db, { displayName });
  const community = createCommunityService(db, { displayName });
  const placeStatus = createPlaceStatusService(db, { lastReviewAt: reviews.lastReviewAt });
  const auth = createAuthService({
    db,
    mailer: createMailer(config.SMTP_HOST, config.SMTP_PORT, config.MAIL_FROM),
    otpPepper: config.OTP_PEPPER,
    refreshTtlDays: config.REFRESH_TOKEN_TTL_DAYS,
    profiles: users,
  });
  // Сонирхлын дохио нь туслах зүйл: хадгалж чадаагүй ч хэрэглэгчийн хүсэлт амжилттай хэвээр.
  const onInterest: OnInterest = (accountId, topics, kind) => {
    interests.record(accountId, topics, kind).catch((err: Error) => {
      app.log.warn({ err: err.message, kind }, "interest signal not saved");
    });
  };

  // --- Chat ---
  const searchProducts = createProductSearch(catalog, reviews);
  const claude = config.ANTHROPIC_API_KEY ? { apiKey: config.ANTHROPIC_API_KEY, model: config.CLAUDE_MODEL } : null;
  if (!claude) app.log.warn("ANTHROPIC_API_KEY алга: chat зөвхөн Gate + дүрмээр хариулна.");
  const createEmergencyTriage = () => {
    if (claude) {
      return createTriage({ ...claude, log: (e) => app.log.warn({ triage: e }, "emergency triage failed") });
    }
    return config.E2E_SEED ? fakeTriage : null; // E2E-д Claude-гүй тул тэмдэгт хувилбар
  };

  // --- Route-ууд ---
  await app.register(systemRoutes, { config, db, redis });
  await app.register(authRoutes, {
    auth,
    keys,
    issuer: config.JWT_ISSUER,
    accessTtlSec: config.ACCESS_TOKEN_TTL_SEC,
    refreshTtlDays: config.REFRESH_TOKEN_TTL_DAYS,
    cookieSecure: config.COOKIE_SECURE,
    authRateLimitPerMin: config.RATE_LIMIT_AUTH_PER_MIN,
  });
  await app.register(usersRoutes, { users, interests });
  await app.register(placesRoutes, {
    places,
    placeNames,
    placeStatus,
    areas,
    reviews,
    devSeed: config.E2E_SEED,
    onInterest,
  });
  await app.register(catalogRoutes, { catalog, reviews });
  await app.register(reviewsRoutes, { reviews, places, catalog, onInterest });
  await app.register(communityRoutes, { community, places });
  await app.register(chatRoutes, {
    search: createPlaceSearch(places, reviews),
    resolveArea: (spans) => areas.resolve(spans),
    searchProducts,
    assistant: claude ? createAssistant(claude) : null,
    triage: createEmergencyTriage(),
    limits: createChatLimits(redis, { perMinute: config.CHAT_PER_MIN, llmPerDay: config.CHAT_LLM_PER_DAY }),
    onInterest,
  });
  // Зөвхөн E2E тестэд: Claude-ийн search_products хэрэгслийн функцийг шууд шалгах.
  if (config.E2E_SEED) {
    app.get("/dev/search-products", async (req) => {
      const { q, category } = req.query as { q?: string; category?: ProductCategory };
      return { items: await searchProducts({ query: q, category }) };
    });
  }

  app.addHook("onClose", async () => {
    await db.end();
    redis.disconnect();
  });
  return app;
}
