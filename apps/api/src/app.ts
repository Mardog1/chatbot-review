import { join } from "node:path";
import cookie from "@fastify/cookie";
import helmet from "@fastify/helmet";
import rateLimit from "@fastify/rate-limit";
import Fastify, { type FastifyRequest } from "fastify";
import { Redis } from "ioredis";
import { ZodError } from "zod";
import type { Config } from "./config.js";
import { createDb, migrate } from "./db.js";
import { detectSubtype } from "./lexicon/intents.js";
import { type ProductCategory, productCategory } from "./lexicon/products.js";
import { createMailer } from "./modules/auth/mailer.js";
import { authRoutes } from "./modules/auth/routes.js";
import { AuthError, createAuthService } from "./modules/auth/service.js";
import { loadKeys, verifyAccessToken } from "./modules/auth/tokens.js";
import { catalogRoutes } from "./modules/catalog/routes.js";
import { createCatalogService } from "./modules/catalog/service.js";
import { createAssistant } from "./modules/chat/assistant.js";
import { chatRoutes } from "./modules/chat/routes.js";
import { createTriage, fakeTriage } from "./modules/chat/triage.js";
import type { SearchPlaces, SearchProducts } from "./modules/chat/types.js";
import { createAreasService } from "./modules/places/areas.js";
import { placesRoutes } from "./modules/places/routes.js";
import { createPlacesService } from "./modules/places/service.js";
import { reviewsRoutes } from "./modules/reviews/routes.js";
import { createReviewsService, ReviewError } from "./modules/reviews/service.js";
import { createInterestsService } from "./modules/users/interests.js";
import { usersRoutes } from "./modules/users/routes.js";
import { createUsersService } from "./modules/users/service.js";
import type { OnInterest } from "./modules/users/types.js";

declare module "fastify" {
  interface FastifyRequest {
    accountId?: string;
  }
  interface FastifyInstance {
    requireAuth: (req: FastifyRequest) => Promise<void>;
    optionalAuth: (req: FastifyRequest) => Promise<void>;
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

  // Token байвал хэрэглэгчийг таньна, байхгүй/буруу бол нэргүйгээр үргэлжилнэ (community гэх мэт нээлттэй хуудас).
  app.decorate("optionalAuth", async (req: FastifyRequest) => {
    const header = req.headers.authorization;
    if (!header?.startsWith("Bearer ")) return;
    try {
      req.accountId = await verifyAccessToken(keys, config.JWT_ISSUER, header.slice(7));
    } catch {
      /* нэргүй */
    }
  });

  app.setErrorHandler((err, req, reply) => {
    if (err instanceof AuthError || err instanceof ReviewError) return reply.code(err.status).send({ error: err.code });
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

  // Browser-т хэрэгтэй нээлттэй тохиргоо. Maps key нь browser key тул нууц биш (referrer-ээр хязгаарлана).
  app.get("/config/public", async (_req, reply) => {
    reply.header("cache-control", "public, max-age=300");
    const google = config.MAP_PROVIDER === "google" && Boolean(config.GOOGLE_MAPS_API_KEY);
    return {
      mapProvider: google ? "google" : "osm",
      mapsKey: google ? config.GOOGLE_MAPS_API_KEY : null,
      mapsMapId: config.GOOGLE_MAPS_MAP_ID,
    };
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
  const interests = createInterestsService(db);
  const onInterest: OnInterest = (id, topics, kind) => interests.record(id, topics, kind);
  await app.register(usersRoutes, { users, interests });

  const places = createPlacesService(db);
  const areas = createAreasService(db);
  const reviews = createReviewsService(db, {
    displayName: async (id) => (await users.getMe(id))?.displayName ?? null,
  });
  await app.register(placesRoutes, { places, areas, reviews, devSeed: config.E2E_SEED, onInterest });
  const catalog = createCatalogService(db);
  await app.register(catalogRoutes, { catalog, reviews });
  await app.register(reviewsRoutes, { reviews, places, catalog, onInterest });

  // Chat модуль газрын санг зөвхөн энэ interface-ээр харна.
  const search: SearchPlaces = async ({ location, category, query: q0, subtype: st0, open24, sort, limit = 5 }) => {
    let query = q0,
      subtype = st0;
    // Claude "supplement", "шүдний" гэх мэт төрлийг query-гаар өгвөл нэрээр биш OSM төрлөөр (kind) хайна.
    if (query && category && !subtype) {
      const st = detectSubtype(query, category);
      if (st) {
        subtype = st;
        query = undefined;
      }
    }
    const take = sort === "rating" ? 30 : limit + 5;
    const found = await places.nearby({
      ...location,
      category,
      query,
      subtype,
      open24,
      radiusM: open24 ? 10_000 : 5000,
      limit: take,
    });
    // Давхардлыг places.nearby өөрөө хасна.
    const stats = await reviews.stats(found.map((p) => p.id));
    let items = found.map((p) => ({
      id: p.id,
      name: p.name,
      category: p.category,
      lat: p.lat,
      lng: p.lng,
      address: p.address,
      distanceM: p.distanceM ?? null,
      rating: stats.get(p.id) ?? null,
      open24: p.open24,
      open24Assumed: p.open24Assumed,
    }));
    if (sort === "rating") {
      items = items.sort(
        (a, b) => (b.rating?.avg ?? 0) - (a.rating?.avg ?? 0) || (a.distanceM ?? 0) - (b.distanceM ?? 0),
      );
    }
    return items.slice(0, limit);
  };
  // Зөвхөн review-тэй барааг, үнэлгээгээр эрэмбэлж, хэдэн бодит сэтгэгдэлтэй нь буцаана.
  const ratedProducts = async (category: ProductCategory | undefined, q: string | undefined) => {
    const found = await catalog.search({ category, q, limit: 100 });
    const stats = await reviews.stats(found.map((p) => p.id));
    return found
      .filter((p) => stats.has(p.id))
      .map((p) => ({ ...p, rating: stats.get(p.id)! }))
      .sort((a, b) => b.rating.avg - a.rating.avg || b.rating.count - a.rating.count);
  };
  // Claude "нүүрний тос" гэх мэт ерөнхий төрлийн үгийг query-д өгдөг: нэрээр олдохгүй бол
  // ангиллаар (өгсөн эсвэл query-оос таньсан) дахин хайна (INCIDENTS 2026-12-19).
  const searchProducts: SearchProducts = async ({ category, query, limit = 5 }) => {
    let rated = await ratedProducts(category, query?.trim() || undefined);
    if (!rated.length && query?.trim()) {
      const cat = category ?? productCategory(query) ?? undefined;
      if (cat) rated = await ratedProducts(cat, undefined);
    }
    rated = rated.slice(0, limit);
    return Promise.all(
      rated.map(async (p) => ({
        ...p,
        reviews: (await reviews.feed({ placeId: p.id, limit: 3 })).map((r) => ({
          rating: r.rating,
          body: r.body.slice(0, 200),
        })),
      })),
    );
  };
  const assistant = config.ANTHROPIC_API_KEY
    ? createAssistant({ apiKey: config.ANTHROPIC_API_KEY, model: config.CLAUDE_MODEL })
    : null;
  if (!assistant) app.log.warn("ANTHROPIC_API_KEY алга: chat зөвхөн Gate + дүрмээр хариулна.");
  // Зөвхөн E2E тестэд: Claude-ийн search_products хэрэгслийн функцийг шууд шалгах.
  if (config.E2E_SEED)
    app.get("/dev/search-products", async (req) => {
      const q = req.query as { q?: string; category?: ProductCategory };
      return { items: await searchProducts({ query: q.q, category: q.category }) };
    });
  // Яаралтай тусламжийн AI давхар шалгалт; E2E-д Claude-гүй тул тэмдэгт хувилбар.
  const triage = config.ANTHROPIC_API_KEY
    ? createTriage({
        apiKey: config.ANTHROPIC_API_KEY,
        model: config.CLAUDE_MODEL,
        log: (e) => app.log.warn({ triage: e }, "emergency triage failed"),
      })
    : config.E2E_SEED
      ? fakeTriage
      : null;
  await app.register(chatRoutes, {
    redis,
    search,
    resolveArea: (spans) => areas.resolve(spans),
    searchProducts,
    assistant,
    triage,
    perMinute: config.CHAT_PER_MIN,
    llmPerDay: config.CHAT_LLM_PER_DAY,
    onInterest,
  });

  app.addHook("onClose", async () => {
    await db.end();
    redis.disconnect();
  });
  return app;
}
