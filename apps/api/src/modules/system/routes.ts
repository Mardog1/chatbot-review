import type { FastifyInstance } from "fastify";
import type { Redis } from "ioredis";
import type { Config } from "../../config.js";
import type { Db } from "../../db.js";
import type { Settings } from "../../settings/store.js";

/** Эрүүл мэндийн шалгалт (healthz, readyz) ба browser-т хэрэгтэй нээлттэй тохиргоо. */
export async function systemRoutes(
  app: FastifyInstance,
  opts: { config: Config; settings: Settings; db: Db; redis: Redis },
) {
  const { config, settings, db, redis } = opts;

  // Maps key нь browser key тул нууц биш (referrer-ээр хязгаарлана).
  app.get("/config/public", async (_req, reply) => {
    reply.header("cache-control", "public, max-age=300");
    const google = settings.current.MAP_PROVIDER === "google" && Boolean(config.GOOGLE_MAPS_API_KEY);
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
    } catch {
      return reply.code(503).send({ status: "not_ready" });
    }
    // Redis-гүй ч хүсэлтэд хариулна (counter.ts), тиймээс instance-ийг хасах шалтгаан биш.
    return { status: redis.status === "ready" ? "ready" : "degraded" };
  });
}
