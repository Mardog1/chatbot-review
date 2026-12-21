import type { FastifyInstance } from "fastify";
import { z } from "zod";
import type { ReviewsService } from "../reviews/service.js";
import type { OnInterest } from "../users/types.js";
import type { AreasService } from "./areas.js";
import { branchToInput } from "./branches.js";
import { CATEGORIES, type Place, type PlacesService } from "./service.js";

const ListQuery = z.object({
  category: z.enum(CATEGORIES).optional(),
  after: z.uuid().optional(),
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
});
const DevArea = z.object({
  sourceId: z.string().min(1).max(100),
  name: z.string().min(1).max(200),
  kind: z.string().min(1).max(40),
  lat: z.number(),
  lng: z.number(),
  label: z.string().max(200).optional(),
});
const Id = z.object({ id: z.uuid() });

const DevPlace = z.object({
  sourceId: z.string().min(1).max(100),
  name: z.string().min(1).max(200),
  category: z.enum(CATEGORIES),
  kind: z.string().max(40).optional(),
  openingHours: z.string().max(100).optional(),
  lat: z.number(),
  lng: z.number(),
  address: z.string().max(300).optional(),
  phone: z.string().max(40).optional(),
});

export async function placesRoutes(
  app: FastifyInstance,
  opts: {
    places: PlacesService;
    areas: AreasService;
    reviews: ReviewsService;
    devSeed: boolean;
    onInterest?: OnInterest;
  },
) {
  const withStats = async (list: Place[]) => {
    const stats = await opts.reviews.stats(list.map((p) => p.id));
    return list.map((p) => ({ ...p, rating: stats.get(p.id) ?? null }));
  };

  // Нээлттэй (нэвтрэхгүйгээр). CDN/browser 60 секунд cache хийж болно.
  app.get("/places", async (req, reply) => {
    const q = ListQuery.parse(req.query);
    const list =
      q.lat != null && q.lng != null
        ? await opts.places.nearby({ lat: q.lat, lng: q.lng, category: q.category, radiusM: 10_000, limit: 20 })
        : await opts.places.list({ category: q.category, after: q.after, limit: 20 });
    reply.header("cache-control", "public, max-age=60");
    return { items: await withStats(list), next: list.length === 20 ? list[list.length - 1]!.id : null };
  });

  // Байршлын ойролцоох танигдах нэр ("1-р хороолол"): chat-д "Та ... орчим байна уу?" гэж асуухад.
  app.get("/places/where", async (req) => {
    const q = z
      .object({ lat: z.coerce.number().min(-90).max(90), lng: z.coerce.number().min(-180).max(180) })
      .parse(req.query);
    return { area: await opts.areas.nearest(q) };
  });

  app.get("/places/:id", { preHandler: app.optionalAuth }, async (req, reply) => {
    const { id } = Id.parse(req.params);
    const place = await opts.places.get(id);
    if (!place) return reply.code(404).send({ error: "not_found" });
    const [withRating] = await withStats([place]);
    const reviews = await opts.reviews.feed({ placeId: id, viewer: req.accountId, limit: 20 });
    // Газрын мэдээлэл аль нээлттэй эх сурвалжаас ирснийг лицензийн дагуу дурдана (decision 0013).
    const sources = [...new Set((await opts.places.sources(id)).map((s) => s.source))];
    const saved = req.accountId ? await opts.places.isSaved(req.accountId, id) : false;
    // Өөрийн review (жагсаалтын эхний 20-д ороогүй байж болно): хуудсан дээр засах боломж өгнө (эзэмшигч 2026-12-21).
    const myReview = req.accountId
      ? ((await opts.reviews.feed({ placeId: id, viewer: req.accountId, author: req.accountId, limit: 1 }))[0] ?? null)
      : null;
    return { place: { ...withRating, sources, saved }, reviews, myReview };
  });

  // Газар хадгалах / хадгалснаа болих (эзэмшигчийн хүсэлт 2026-12-20).
  app.put("/places/:id/save", { preHandler: app.requireAuth }, async (req, reply) => {
    const { id } = Id.parse(req.params);
    const place = await opts.places.get(id);
    if (!place) return reply.code(404).send({ error: "not_found" });
    await opts.places.setSaved(req.accountId!, id, true);
    void opts.onInterest?.(req.accountId!, [place.category], "save").catch(() => {});
    return { saved: true };
  });
  app.delete("/places/:id/save", { preHandler: app.requireAuth }, async (req) => {
    const { id } = Id.parse(req.params);
    await opts.places.setSaved(req.accountId!, id, false);
    return { saved: false };
  });
  app.get("/me/saved-places", { preHandler: app.requireAuth }, async (req) => {
    return { items: await withStats(await opts.places.savedList(req.accountId!)) };
  });

  // Зөвхөн E2E тестэд: E2E_SEED=true үед л бүртгэгдэнэ (production-д хэзээ ч асаахгүй).
  if (opts.devSeed) {
    app.post("/dev/places", async (req, reply) => {
      const p = DevPlace.parse(req.body);
      const id = await opts.places.upsert({ ...p, source: "test", attribution: "E2E test" });
      opts.areas.invalidate();
      return reply.code(201).send({ id });
    });
    // Overture import-ийн нэгтгэх логикийг E2E-д шалгах (интернэтгүй): нэг бичлэгийг mergeExternal-аар оруулна.
    app.post("/dev/places-merge", async (req, reply) => {
      const p = DevPlace.extend({
        source: z.literal("test-overture"),
        phone: z.string().max(40).optional(),
        website: z.string().max(200).optional(),
        facebook: z.string().max(200).optional(),
      }).parse(req.body);
      const res = await opts.places.mergeExternal({ ...p, attribution: "E2E test" });
      opts.areas.invalidate();
      return reply.code(201).send(res);
    });
    // Цэвэрлэх pipeline (decision 0018): брэндийн CSV мөрийг import-тэй ижил дүрмээр оруулна (source = brand:test-<домэйн>).
    app.post("/dev/branch-row", async (req, reply) => {
      const row = z.record(z.string(), z.string().max(400)).parse(req.body);
      const input = branchToInput(row, "brand:test-");
      if (typeof input === "string") return reply.code(422).send({ skipped: input });
      const res = await opts.places.mergeExternal(input);
      opts.areas.invalidate();
      return reply.code(201).send(res);
    });
    app.get("/dev/merge-candidates", async (req) => {
      const q = z.object({ placeId: z.uuid() }).parse(req.query);
      return {
        items: (await opts.places.mergeCandidates({ limit: 500 })).filter(
          (c) => c.placeId === q.placeId || c.targetId === q.placeId,
        ),
      };
    });
    app.post("/dev/merge-candidates/resolve", async (req) => {
      const b = z
        .object({ placeId: z.uuid(), targetId: z.uuid(), decision: z.enum(["merge", "reject"]) })
        .parse(req.body);
      return {
        result: await opts.places.resolveCandidate(
          b.placeId,
          b.targetId,
          b.decision,
          async (id) => !(await opts.reviews.stats([id])).has(id),
        ),
      };
    });
    // Suite эхлэхэд (e2e/global-setup.ts): хуучин туршилтын газар шинэ тестэд саад болохгүй (INCIDENTS 2026-12-19).
    app.post("/dev/reset-test-places", async () => {
      const removed = await opts.places.removeTestPlaces();
      const removedAreas = await opts.areas.removeTest();
      opts.areas.invalidate();
      return { removed, removedAreas };
    });
    app.post("/dev/areas", async (req, reply) => {
      const a = DevArea.parse(req.body);
      await opts.areas.upsert({ ...a, source: "test" });
      opts.areas.invalidate();
      return reply.code(201).send({ ok: true });
    });
  }
}
