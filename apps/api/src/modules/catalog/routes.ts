import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { hasProfanity } from "../../lexicon/profanity.js";
import type { LimitWrites } from "../../write-limit.js";
import type { ReviewsService } from "../reviews/service.js";
import { type CatalogService, PRODUCT_CATEGORIES, productKey } from "./service.js";

const ListQuery = z.object({
  q: z.string().trim().max(60).optional(),
  category: z.enum(PRODUCT_CATEGORIES).optional(),
});
const Id = z.object({ id: z.uuid() });
const CreateBody = z.object({
  // Түлхүүргүй нэр ("!!!") бүгд нэг бараа болно.
  name: z.string().trim().min(2).max(120).refine(productKey),
  brand: z.string().trim().max(60).optional(),
  category: z.enum(PRODUCT_CATEGORIES).default("other"),
});

/** Бараа бүтээгдэхүүн: хайх, үзэх (нэвтрэхгүйгээр), нэмэх (нэвтэрсэн, review үлдээхдээ). */
export async function catalogRoutes(
  app: FastifyInstance,
  opts: { catalog: CatalogService; reviews: ReviewsService; limitWrites: LimitWrites },
) {
  app.get("/products", async (req, reply) => {
    const q = ListQuery.parse(req.query);
    const items = await opts.reviews.withRatings(
      await opts.catalog.search({ q: q.q, category: q.category, limit: 20 }),
    );
    reply.header("cache-control", "public, max-age=30");
    return { items };
  });

  app.get("/products/:id", { preHandler: app.optionalAuth }, async (req, reply) => {
    const { id } = Id.parse(req.params);
    const product = await opts.catalog.get(id);
    if (!product) return reply.code(404).send({ error: "not_found" });
    const [withRating] = await opts.reviews.withRatings([product]);
    const reviews = await opts.reviews.feed({ placeId: id, viewer: req.accountId, limit: 20 });
    const myReview = await opts.reviews.mine(id, req.accountId);
    return { product: withRating, reviews, myReview };
  });

  // Ижил нэртэй (кирилл/латин, том/жижиг ялгахгүй) бараа байвал түүнийг буцаана.
  app.post("/products", { preHandler: [app.requireAuth, opts.limitWrites] }, async (req, reply) => {
    const b = CreateBody.parse(req.body);
    if (hasProfanity(b.name) || (b.brand && hasProfanity(b.brand))) return reply.code(400).send({ error: "profanity" });
    const { product, created } = await opts.catalog.findOrCreate({ ...b, createdBy: req.accountId! });
    return reply.code(created ? 201 : 200).send({ ...product, created });
  });
}
