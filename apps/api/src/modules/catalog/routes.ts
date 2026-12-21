import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { hasProfanity } from "../../lexicon/profanity.js";
import type { ReviewsService } from "../reviews/service.js";
import { type CatalogService, PRODUCT_CATEGORIES, type Product } from "./service.js";

const ListQuery = z.object({
  q: z.string().trim().max(60).optional(),
  category: z.enum(PRODUCT_CATEGORIES).optional(),
});
const Id = z.object({ id: z.uuid() });
const CreateBody = z.object({
  name: z.string().trim().min(2).max(120),
  brand: z.string().trim().max(60).optional(),
  category: z.enum(PRODUCT_CATEGORIES).default("other"),
});

/** Бараа бүтээгдэхүүн: хайх, үзэх (нэвтрэхгүйгээр), нэмэх (нэвтэрсэн, review үлдээхдээ). */
export async function catalogRoutes(app: FastifyInstance, opts: { catalog: CatalogService; reviews: ReviewsService }) {
  const withStats = async (list: Product[]) => {
    const stats = await opts.reviews.stats(list.map((p) => p.id));
    return list.map((p) => ({ ...p, rating: stats.get(p.id) ?? null }));
  };

  app.get("/products", async (req, reply) => {
    const q = ListQuery.parse(req.query);
    const items = await withStats(await opts.catalog.search({ q: q.q, category: q.category, limit: 20 }));
    reply.header("cache-control", "public, max-age=30");
    return { items };
  });

  app.get("/products/:id", { preHandler: app.optionalAuth }, async (req, reply) => {
    const { id } = Id.parse(req.params);
    const product = await opts.catalog.get(id);
    if (!product) return reply.code(404).send({ error: "not_found" });
    const [withRating] = await withStats([product]);
    const reviews = await opts.reviews.feed({ placeId: id, viewer: req.accountId, limit: 20 });
    const myReview = req.accountId
      ? ((await opts.reviews.feed({ placeId: id, viewer: req.accountId, author: req.accountId, limit: 1 }))[0] ?? null)
      : null;
    return { product: withRating, reviews, myReview };
  });

  // Ижил нэртэй (кирилл/латин, том/жижиг ялгахгүй) бараа байвал түүнийг буцаана.
  app.post("/products", { preHandler: app.requireAuth }, async (req, reply) => {
    const b = CreateBody.parse(req.body);
    if (hasProfanity(b.name) || (b.brand && hasProfanity(b.brand))) return reply.code(400).send({ error: "profanity" });
    const { product, created } = await opts.catalog.findOrCreate({ ...b, createdBy: req.accountId! });
    return reply.code(created ? 201 : 200).send({ ...product, created });
  });
}
