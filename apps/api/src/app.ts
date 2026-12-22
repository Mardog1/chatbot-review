import { join } from "node:path";
import cookie from "@fastify/cookie";
import helmet from "@fastify/helmet";
import rateLimit from "@fastify/rate-limit";
import Fastify, { LogController } from "fastify";
import { Redis } from "ioredis";
import type { Config } from "./config.js";
import { createHitCounter, rateLimitStore } from "./counter.js";
import { createDb, migrate, SERVER_POOL } from "./db.js";
import { registerErrorHandler } from "./errors.js";
import { registerHttpStandard } from "./http-standard.js";
import type { ProductCategory } from "./lexicon/products.js";
import { registerAuthGuards } from "./modules/auth/guards.js";
import { createAuthLimits } from "./modules/auth/limits.js";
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
import { clientErrorRoutes } from "./modules/system/client-errors.js";
import { systemRoutes } from "./modules/system/routes.js";
import { createInterestsService } from "./modules/users/interests.js";
import { usersRoutes } from "./modules/users/routes.js";
import { createUsersService } from "./modules/users/service.js";
import type { OnInterest } from "./modules/users/types.js";
import { registerHttpObservability, requestId } from "./observability/http.js";
import { loggerOptions } from "./observability/logger.js";
import { createMetrics, serveMetrics } from "./observability/metrics.js";
import { DYNAMIC } from "./settings/definitions.js";
import { createSettings } from "./settings/store.js";
import { createWriteLimit } from "./write-limit.js";

const SERVICE = "api";

/** Бүх модулийг угсарна. Модулиуд бие биеэ зөвхөн энд дамжуулсан interface-ээр хардаг (AGENTS.md). */
export async function buildApp(config: Config) {
  const app = Fastify({
    logger: loggerOptions({ service: SERVICE, env: config.APP_ENV, version: config.APP_VERSION }, config.LOG_LEVEL),
    // Хүсэлтийн log-ийг observability/http.ts бичнэ: Fastify-ийнх URL-ийг query-тэй нь (байршил, хайлтын үг) бичдэг.
    logController: new LogController({ disableRequestLogging: true }),
    genReqId: requestId,
    childLoggerFactory: (logger, _bindings, opts) => logger.child({}, opts), // request_id-г requestContext нэмнэ
    trustProxy: true,
    bodyLimit: 32 * 1024,
  });

  // --- Дэд бүтэц ---
  const db = createDb(config.DATABASE_URL, SERVER_POOL);
  const redis = new Redis(config.REDIS_URL, { maxRetriesPerRequest: 2, commandTimeout: 500 });
  const hits = createHitCounter(redis);
  // Чөлөөт холболт тасрахад (бааз, Redis дахин асах) listener байхгүй бол бүх процесс унана.
  db.on("error", (err) => app.log.error({ event: "db.connection_lost", err }, "postgres connection lost"));
  // Дахин холбогдох оролдлого бүрт биш, тасрахад ба сэргэхэд нэг удаа бичнэ.
  let redisLost = false;
  redis.on("error", (err) => {
    if (!redisLost) app.log.error({ event: "redis.connection_lost", err }, "redis lost, counting limits in memory");
    redisLost = true;
  });
  redis.on("ready", () => {
    if (redisLost) app.log.info({ event: "redis.connection_restored" }, "redis connection restored");
    redisLost = false;
  });
  const applied = await migrate(db, join(import.meta.dirname, "..", "migrations"));
  if (applied.length) app.log.info({ event: "db.migrated", applied }, "migrations applied");
  const { keys, generated } = await loadKeys(config.JWT_PRIVATE_KEY);
  if (generated) {
    app.log.warn({ event: "auth.temporary_key" }, "JWT_PRIVATE_KEY тохируулаагүй: түр түлхүүр (зөвхөн local/dev)");
  }

  // --- Metric, динамик тохиргоо ---
  const metrics = createMetrics(SERVICE, db);
  registerHttpObservability(app, metrics);
  const metricsServer = await serveMetrics(metrics.registry, config.METRICS_PORT);
  const settings = createSettings(db, SERVICE, DYNAMIC.parse(config), {
    changed: (changes) => {
      app.log.level = settings.current.LOG_LEVEL;
      app.log.info({ event: "config.changed", changes }, "settings changed");
    },
    invalid: (key) => app.log.warn({ event: "config.invalid", key }, "invalid setting ignored"),
    failed: (err) =>
      app.log.warn({ event: "config.refresh_failed", err }, "settings refresh failed, using last values"),
  });
  await settings.refresh();
  settings.start(config.SETTINGS_REFRESH_SEC);

  // API зөвхөн өгөгдөл буцаана: хариуг browser хуудас болгож нээсэн ч юу ч ажиллахгүй.
  await app.register(helmet, {
    contentSecurityPolicy: { useDefaults: false, directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] } },
  });
  await app.register(cookie);
  await app.register(rateLimit, {
    global: true,
    max: () => settings.current.RATE_LIMIT_GLOBAL_PER_MIN,
    timeWindow: "1 minute",
    store: rateLimitStore(hits),
  });
  registerAuthGuards(app, keys, config.JWT_ISSUER);
  registerErrorHandler(app);
  registerHttpStandard(app);
  const limitWrites = createWriteLimit(hits, () => settings.current.WRITES_PER_10MIN);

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
    limits: createAuthLimits(hits, () => settings.current.LOGIN_PER_ACCOUNT_15MIN),
  });
  // Сонирхлын дохио нь туслах зүйл: хадгалж чадаагүй ч хэрэглэгчийн хүсэлт амжилттай хэвээр.
  const onInterest: OnInterest = (accountId, topics, kind) => {
    interests.record(accountId, topics, kind).catch((err: Error) => {
      app.log.warn({ event: "interests.save_failed", err, kind }, "interest signal not saved");
    });
  };

  // --- Chat ---
  const searchProducts = createProductSearch(catalog, reviews);
  const claude = config.ANTHROPIC_API_KEY
    ? { apiKey: config.ANTHROPIC_API_KEY, model: () => settings.current.CLAUDE_MODEL, onCall: metrics.llmCall }
    : null;
  if (!claude) app.log.warn({ event: "chat.llm_disabled" }, "ANTHROPIC_API_KEY алга: chat зөвхөн Gate + дүрмээр");
  const createEmergencyTriage = () => {
    if (claude) {
      return createTriage({
        ...claude,
        log: (e) => app.log.warn({ event: "chat.triage_failed", ...e }, "emergency triage failed"),
      });
    }
    return config.E2E_SEED ? fakeTriage : null; // E2E-д Claude-гүй тул тэмдэгт хувилбар
  };

  // --- Route-ууд ---
  await app.register(systemRoutes, { config, settings, db, redis });
  await app.register(clientErrorRoutes, { onError: () => metrics.clientErrors.inc() });
  await app.register(authRoutes, {
    auth,
    keys,
    issuer: config.JWT_ISSUER,
    accessTtlSec: config.ACCESS_TOKEN_TTL_SEC,
    refreshTtlDays: config.REFRESH_TOKEN_TTL_DAYS,
    cookieSecure: config.COOKIE_SECURE,
    authRateLimitPerMin: () => settings.current.RATE_LIMIT_AUTH_PER_MIN,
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
    limitWrites,
  });
  await app.register(catalogRoutes, { catalog, reviews, limitWrites });
  await app.register(reviewsRoutes, { reviews, places, catalog, onInterest, limitWrites });
  await app.register(communityRoutes, { community, places, limitWrites });
  await app.register(chatRoutes, {
    search: createPlaceSearch(places, reviews),
    resolveArea: (spans) => areas.resolve(spans),
    searchProducts,
    assistant: claude ? createAssistant(claude) : null,
    triage: createEmergencyTriage(),
    llmEnabled: () => settings.current.CHAT_LLM_ENABLED,
    limits: createChatLimits(hits, () => ({
      perMinute: settings.current.CHAT_PER_MIN,
      llmPerDay: settings.current.CHAT_LLM_PER_DAY,
    })),
    metrics,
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
    settings.stop();
    metricsServer.close();
    await db.end();
    redis.disconnect();
  });
  return app;
}
