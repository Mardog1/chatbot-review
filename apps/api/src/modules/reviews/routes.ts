import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { hasProfanity } from "../../lexicon/profanity.js";
import type { LimitWrites } from "../../write-limit.js";
import type { CatalogService } from "../catalog/service.js";
import type { PlacesService } from "../places/service.js";
import type { OnInterest } from "../users/types.js";
import type { Review, ReviewsService } from "./service.js";

const CreateBody = z.object({
  // Газар эсвэл бараа: аль нэгийг нь заавал.
  placeId: z.uuid().optional(),
  productId: z.uuid().optional(),
  rating: z.number().int().min(1).max(5),
  body: z.string().trim().max(1000).default(""),
  anonymous: z.boolean().default(false),
  // Хэрэглэгч "review хадгалагдаж, бусдад харагдана" гэдгийг зөвшөөрсөн байх ёстой.
  consent: z.literal(true),
});
const FeedQuery = z.object({ before: z.uuid().optional() });
const PAGE_SIZE = 20;
const Id = z.object({ id: z.uuid() });
const VoteBody = z.object({ on: z.boolean() });

export async function reviewsRoutes(
  app: FastifyInstance,
  opts: {
    reviews: ReviewsService;
    places: PlacesService;
    catalog: CatalogService;
    onInterest: OnInterest;
    limitWrites: LimitWrites;
  },
) {
  app.post("/reviews", { preHandler: [app.requireAuth, opts.limitWrites] }, async (req, reply) => {
    const b = CreateBody.parse(req.body);
    if (hasProfanity(b.body)) return reply.code(400).send({ error: "profanity" });
    if (!b.placeId === !b.productId) return reply.code(400).send({ error: "validation" });
    const place = b.placeId ? await opts.places.get(b.placeId) : null;
    if (b.placeId && !place) return reply.code(404).send({ error: "place_not_found" });
    const product = b.productId ? await opts.catalog.get(b.productId) : null;
    if (b.productId && !product) return reply.code(404).send({ error: "product_not_found" });
    const { review, created } = await opts.reviews.upsert({
      accountId: req.accountId!,
      placeId: (b.placeId ?? b.productId)!,
      targetType: b.productId ? "product" : "place",
      rating: b.rating,
      body: b.body,
      anonymous: b.anonymous,
    });
    const topic = place ? place.category : product ? `product:${product.category}` : null;
    if (topic) opts.onInterest(req.accountId!, [topic], "review");
    return reply.code(created ? 201 : 200).send(review);
  });

  // Review-д газар/барааны товч мэдээлэл нэмнэ.
  const withTargets = async (reviews: Review[]) => {
    const ids = (t: "place" | "product") => [
      ...new Set(reviews.filter((r) => r.targetType === t).map((r) => r.placeId)),
    ];
    const [places, products] = await Promise.all([
      opts.places.getMany(ids("place")),
      opts.catalog.getMany(ids("product")),
    ]);
    return reviews.map((r) => {
      if (r.targetType === "product") {
        const p = products.get(r.placeId);
        return {
          ...r,
          place: null,
          product: p ? { id: p.id, name: p.name, brand: p.brand, category: p.category } : null,
        };
      }
      const p = places.get(r.placeId);
      return { ...r, place: p ? { id: p.id, name: p.name, category: p.category } : null, product: null };
    });
  };

  /** Хариу: review-ууд ба дараагийн хуудасны cursor (дууссан бол null). */
  const toPage = async (reviews: Review[]) => ({
    items: await withTargets(reviews),
    next: reviews.length === PAGE_SIZE ? reviews[reviews.length - 1]!.id : null,
  });

  // Community урсгал: нэвтрэхгүйгээр үзнэ. Нэвтэрсэн бол "voted" талбар зөв гарна.
  app.get("/community/feed", { preHandler: app.optionalAuth }, async (req) => {
    const q = FeedQuery.parse(req.query);
    const reviews = await opts.reviews.feed({ viewer: req.accountId, before: q.before, limit: PAGE_SIZE });
    return toPage(reviews);
  });

  // Миний үлдээсэн review-ууд (нэргүй үлдээснийг ч эзэн нь харна; эзэмшигчийн хүсэлт 2026-12-20).
  app.get("/me/reviews", { preHandler: app.requireAuth }, async (req) => {
    const q = FeedQuery.parse(req.query);
    const reviews = await opts.reviews.feed({
      viewer: req.accountId,
      author: req.accountId,
      before: q.before,
      limit: PAGE_SIZE,
    });
    return toPage(reviews);
  });

  app.post("/reviews/:id/vote", { preHandler: [app.requireAuth, opts.limitWrites] }, async (req) => {
    const { id } = Id.parse(req.params);
    const { on } = VoteBody.parse(req.body);
    return opts.reviews.vote(id, req.accountId!, on);
  });
}
