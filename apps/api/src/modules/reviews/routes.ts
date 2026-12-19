import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { hasProfanity } from "../../lexicon/profanity.js";
import type { PlacesService } from "../places/service.js";
import { type ReviewsService } from "./service.js";

const CreateBody = z.object({
  placeId: z.uuid(),
  rating: z.number().int().min(1).max(5),
  body: z.string().trim().max(1000).default(""),
  anonymous: z.boolean().default(false),
  // Хэрэглэгч "review хадгалагдаж, бусдад харагдана" гэдгийг зөвшөөрсөн байх ёстой.
  consent: z.literal(true),
});
const FeedQuery = z.object({ before: z.uuid().optional() });
const Id = z.object({ id: z.uuid() });
const VoteBody = z.object({ on: z.boolean() });

export async function reviewsRoutes(app: FastifyInstance, opts: { reviews: ReviewsService; places: PlacesService }) {
  app.post("/reviews", { preHandler: app.requireAuth }, async (req, reply) => {
    const b = CreateBody.parse(req.body);
    if (hasProfanity(b.body)) return reply.code(400).send({ error: "profanity" });
    if (!(await opts.places.get(b.placeId))) return reply.code(404).send({ error: "place_not_found" });
    const review = await opts.reviews.upsert({ accountId: req.accountId!, placeId: b.placeId, rating: b.rating, body: b.body, anonymous: b.anonymous });
    return reply.code(201).send(review);
  });

  // Community урсгал: нэвтрэхгүйгээр үзнэ. Нэвтэрсэн бол "voted" талбар зөв гарна.
  app.get("/community/feed", { preHandler: app.optionalAuth }, async (req) => {
    const q = FeedQuery.parse(req.query);
    const reviews = await opts.reviews.feed({ viewer: req.accountId, before: q.before, limit: 20 });
    const places = await opts.places.getMany([...new Set(reviews.map((r) => r.placeId))]);
    return {
      items: reviews.map((r) => {
        const p = places.get(r.placeId);
        return { ...r, place: p ? { id: p.id, name: p.name, category: p.category } : null };
      }),
      next: reviews.length === 20 ? reviews[reviews.length - 1]!.id : null,
    };
  });

  app.post("/reviews/:id/vote", { preHandler: app.requireAuth }, async (req) => {
    const { id } = Id.parse(req.params);
    const { on } = VoteBody.parse(req.body);
    return opts.reviews.vote(id, req.accountId!, on);
  });
}
