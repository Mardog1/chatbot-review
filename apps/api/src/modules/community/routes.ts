import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { hasProfanity } from "../../lexicon/profanity.js";
import type { LimitWrites } from "../../write-limit.js";
import type { PlacesService } from "../places/service.js";
import type { CommunityService, Post } from "./service.js";

const PAGE_SIZE = 20;
const text = (max: number) => z.string().trim().max(max).default("");
const ListQuery = z.object({
  sort: z.enum(["hot", "new"]).default("hot"),
  filter: z.enum(["praise", "critique", "talk"]).optional(),
  place: z.uuid().optional(),
  offset: z.coerce.number().int().min(0).max(10_000).default(0),
});
const PostBody = z
  .object({
    placeId: z.uuid().nullish(),
    good: text(2000),
    bad: text(2000),
    body: text(2000),
    anonymous: z.boolean().default(false),
    // Анх бичихэд заавал true; дараа нь өмнөх зөвшөөрөл хүчинтэй.
    consent: z.boolean().default(false),
  })
  .refine((b) => b.good || b.bad || b.body, { path: ["body"] })
  // Магтаал, шүүмж нь тодорхой газрын тухай байна.
  .refine((b) => b.placeId || !(b.good || b.bad), { path: ["placeId"] });
const CommentBody = z.object({
  parentId: z.uuid().nullish(),
  body: z.string().trim().min(1).max(1000),
  anonymous: z.boolean().default(false),
  consent: z.boolean().default(false),
});
const VoteBody = z.object({ value: z.union([z.literal(-1), z.literal(0), z.literal(1)]) });
const Id = z.object({ id: z.uuid() });

/** Community: газрын талаарх пост, сэтгэгдэл, санал. Унших нь нээлттэй, бичих, санал өгөхөд нэвтэрнэ. */
export async function communityRoutes(
  app: FastifyInstance,
  opts: { community: CommunityService; places: PlacesService; limitWrites: LimitWrites },
) {
  const { community, places } = opts;

  const withPlaces = async (posts: Post[]) => {
    const byId = await places.getMany([...new Set(posts.flatMap((p) => p.placeId ?? []))]);
    return posts.map(({ placeId, ...post }) => {
      const p = placeId ? byId.get(placeId) : undefined;
      return { ...post, place: p ? { id: p.id, name: p.name, category: p.category, address: p.address } : null };
    });
  };

  app.get("/posts", { preHandler: app.optionalAuth }, async (req) => {
    const q = ListQuery.parse(req.query);
    const posts = await community.listPosts({
      viewer: req.accountId,
      sort: q.sort,
      filter: q.filter,
      placeId: q.place,
      offset: q.offset,
      limit: PAGE_SIZE,
    });
    return { items: await withPlaces(posts), next: posts.length === PAGE_SIZE ? q.offset + PAGE_SIZE : null };
  });

  app.get("/posts/:id", { preHandler: app.optionalAuth }, async (req, reply) => {
    const { id } = Id.parse(req.params);
    const found = await community.getPost(id, req.accountId);
    if (!found) return reply.code(404).send({ error: "not_found" });
    const [post] = await withPlaces([found.post]);
    return { post, comments: found.comments };
  });

  app.post("/posts", { preHandler: app.requireAuth }, async (req, reply) => {
    const b = PostBody.parse(req.body);
    if ([b.good, b.bad, b.body].some(hasProfanity)) return reply.code(400).send({ error: "profanity" });
    if (b.placeId && !(await places.get(b.placeId))) return reply.code(404).send({ error: "place_not_found" });
    const post = await community.createPost({ ...b, placeId: b.placeId ?? null, accountId: req.accountId! });
    const [item] = await withPlaces([post]);
    return reply.code(201).send(item);
  });

  app.delete("/posts/:id", { preHandler: app.requireAuth }, async (req, reply) => {
    await community.deletePost(Id.parse(req.params).id, req.accountId!);
    return reply.code(204).send();
  });

  app.post("/posts/:id/vote", { preHandler: [app.requireAuth, opts.limitWrites] }, async (req) => {
    const { value } = VoteBody.parse(req.body);
    return community.vote("post", Id.parse(req.params).id, req.accountId!, value);
  });

  app.post("/posts/:id/comments", { preHandler: app.requireAuth }, async (req, reply) => {
    const { id } = Id.parse(req.params);
    const b = CommentBody.parse(req.body);
    if (hasProfanity(b.body)) return reply.code(400).send({ error: "profanity" });
    const comment = await community.createComment({
      ...b,
      postId: id,
      parentId: b.parentId ?? null,
      accountId: req.accountId!,
    });
    return reply.code(201).send(comment);
  });

  app.delete("/comments/:id", { preHandler: app.requireAuth }, async (req, reply) => {
    await community.deleteComment(Id.parse(req.params).id, req.accountId!);
    return reply.code(204).send();
  });

  app.post("/comments/:id/vote", { preHandler: [app.requireAuth, opts.limitWrites] }, async (req) => {
    const { value } = VoteBody.parse(req.body);
    return community.vote("comment", Id.parse(req.params).id, req.accountId!, value);
  });

  /** Хэрэглэгч нийтлэх зөвшөөрлөө өмнө нь өгсөн эсэх: UI зөвхөн анх удаа асууна. */
  app.get("/me/community", { preHandler: app.requireAuth }, async (req) => ({
    consented: await community.hasConsent(req.accountId!),
  }));
}
