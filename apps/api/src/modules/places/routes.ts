import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { UB_CENTER } from "../../geo.js";
import type { LimitWrites } from "../../write-limit.js";
import type { ReviewsService } from "../reviews/service.js";
import type { OnInterest } from "../users/types.js";
import type { AreasService } from "./areas.js";
import { branchToInput } from "./branches.js";
import type { NameSearch } from "./name-search.js";
import { CATEGORIES, type PlacesService } from "./service.js";
import type { PlaceStatusService } from "./status-service.js";

const PAGE_SIZE = 20;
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
const SearchQuery = z.object({
  q: z.string().trim().min(1).max(60),
  lat: z.coerce.number().min(-90).max(90).default(UB_CENTER.lat),
  lng: z.coerce.number().min(-180).max(180).default(UB_CENTER.lng),
});
const SEARCH_LIMIT = 8;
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
  /** Эх сурвалжийн анхны бичлэг (OSM tag, Overture operating_status): хаагдсан эсэхийн дүрмийг шалгахад. */
  raw: z.record(z.string(), z.unknown()).optional(),
});

export async function placesRoutes(
  app: FastifyInstance,
  opts: {
    places: PlacesService;
    placeNames: NameSearch;
    placeStatus: PlaceStatusService;
    areas: AreasService;
    reviews: ReviewsService;
    devSeed: boolean;
    onInterest: OnInterest;
    limitWrites: LimitWrites;
  },
) {
  // Нээлттэй (нэвтрэхгүйгээр). CDN/browser 60 секунд cache хийж болно.
  app.get("/places", async (req, reply) => {
    const q = ListQuery.parse(req.query);
    // Зайгаар эрэмбэлсэн жагсаалтад cursor байхгүй: `after` нь зөвхөн нэрийн дарааллаар ажиллана.
    const byDistance = q.lat != null && q.lng != null;
    const list = byDistance
      ? await opts.places.nearby({ lat: q.lat!, lng: q.lng!, category: q.category, radiusM: 10_000, limit: PAGE_SIZE })
      : await opts.places.list({ category: q.category, after: q.after, limit: PAGE_SIZE });
    reply.header("cache-control", "public, max-age=60");
    const next = !byDistance && list.length === PAGE_SIZE ? list[list.length - 1]!.id : null;
    return { items: await opts.reviews.withRatings(list), next };
  });

  // Байршлын ойролцоох танигдах нэр ("1-р хороолол"): chat-д "Та ... орчим байна уу?" гэж асуухад.
  app.get("/places/where", async (req) => {
    const q = z
      .object({ lat: z.coerce.number().min(-90).max(90), lng: z.coerce.number().min(-180).max(180) })
      .parse(req.query);
    return { area: await opts.areas.nearest(q) };
  });

  // Нэрээр хайх (кирилл, латин аль ч бичлэгээр): Community-д газар сонгоход.
  app.get("/places/search", async (req) => {
    const { q, lat, lng } = SearchQuery.parse(req.query);
    const hits = await opts.placeNames.search(q, { lat, lng }, SEARCH_LIMIT);
    const byId = await opts.places.getMany(hits.map((h) => h.id));
    return {
      items: hits.flatMap((h) => {
        const p = byId.get(h.id);
        return p ? [{ ...p, distanceM: h.distanceM }] : [];
      }),
    };
  });

  app.get("/places/:id", { preHandler: app.optionalAuth }, async (req, reply) => {
    const { id } = Id.parse(req.params);
    const place = await opts.places.get(id);
    if (!place) return reply.code(404).send({ error: "not_found" });
    const [withRating] = await opts.reviews.withRatings([place]);
    const reviews = await opts.reviews.feed({ placeId: id, viewer: req.accountId, limit: 20 });
    // Газрын мэдээлэл аль нээлттэй эх сурвалжаас ирснийг лицензийн дагуу дурдана (decision 0013).
    const sources = [...new Set((await opts.places.sources(id)).map((s) => s.source))];
    const saved = req.accountId ? await opts.places.isSaved(req.accountId, id) : false;
    // Өөрийн review (жагсаалтын эхний 20-д ороогүй байж болно): хуудсан дээр засах боломж өгнө (эзэмшигч 2026-12-21).
    const myReview = await opts.reviews.mine(id, req.accountId);
    const myReport = await opts.placeStatus.myReport(id, req.accountId);
    return { place: { ...withRating, sources, saved }, reviews, myReview, myReport };
  });

  // "Энэ газар хаагдсан" / "ажиллаж байна" мэдэгдэл (эзэмшигч 2026-12-21, decision 0021). Нэг хүн газрыг нууж чадахгүй:
  // 1 мэдэгдэл → баталгаагүй (доош), 2 → хаагдсан байж магадгүй (нуугдана), 3 → хаагдсан. Шинэ review буцааж нээнэ.
  app.post("/places/:id/report", { preHandler: [app.requireAuth, opts.limitWrites] }, async (req, reply) => {
    const { id } = Id.parse(req.params);
    const { kind } = z.object({ kind: z.enum(["closed", "open"]) }).parse(req.body);
    if (!(await opts.places.get(id))) return reply.code(404).send({ error: "not_found" });
    const status = await opts.placeStatus.report(id, req.accountId!, kind);
    return { status, myReport: kind };
  });

  // Газар хадгалах / хадгалснаа болих (эзэмшигчийн хүсэлт 2026-12-20).
  app.put("/places/:id/save", { preHandler: [app.requireAuth, opts.limitWrites] }, async (req, reply) => {
    const { id } = Id.parse(req.params);
    const place = await opts.places.get(id);
    if (!place) return reply.code(404).send({ error: "not_found" });
    await opts.places.setSaved(req.accountId!, id, true);
    opts.onInterest(req.accountId!, [place.category], "save");
    return { saved: true };
  });
  app.delete("/places/:id/save", { preHandler: app.requireAuth }, async (req) => {
    const { id } = Id.parse(req.params);
    await opts.places.setSaved(req.accountId!, id, false);
    return { saved: false };
  });
  app.get("/me/saved-places", { preHandler: app.requireAuth }, async (req) => {
    return { items: await opts.reviews.withRatings(await opts.places.savedList(req.accountId!)) };
  });

  // Зөвхөн E2E тестэд: E2E_SEED=true үед л бүртгэгдэнэ (production-д хэзээ ч асаахгүй).
  if (opts.devSeed) {
    app.post("/dev/places", async (req, reply) => {
      const p = DevPlace.parse(req.body);
      const id = await opts.places.upsert({ ...p, source: "test", attribution: "E2E test" });
      opts.areas.invalidate();
      opts.placeNames.invalidate();
      return reply.code(201).send({ id });
    });
    // Overture import-ийн нэгтгэх логикийг E2E-д шалгах (интернэтгүй): нэг бичлэгийг mergeExternal-аар оруулна.
    app.post("/dev/places-merge", async (req, reply) => {
      const p = DevPlace.extend({
        source: z.enum(["test-overture", "test-foursquare"]),
        raw: z.record(z.string(), z.string().max(200)).optional(),
        phone: z.string().max(40).optional(),
        website: z.string().max(200).optional(),
        facebook: z.string().max(200).optional(),
      }).parse(req.body);
      const res = await opts.places.mergeExternal({ ...p, attribution: "E2E test" });
      opts.areas.invalidate();
      opts.placeNames.invalidate();
      return reply.code(201).send(res);
    });
    // Цэвэрлэх pipeline (decision 0018): брэндийн CSV мөрийг import-тэй ижил дүрмээр оруулна (source = brand:test-<домэйн>).
    app.post("/dev/branch-row", async (req, reply) => {
      const row = z.record(z.string(), z.string().max(400)).parse(req.body);
      const input = branchToInput(row, "brand:test-");
      if (typeof input === "string") return reply.code(422).send({ skipped: input });
      const res = await opts.places.mergeExternal(input);
      opts.areas.invalidate();
      opts.placeNames.invalidate();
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
      opts.placeNames.invalidate();
      return { removed, removedAreas };
    });
    // Status-ийг дахин тооцно (import-ийн дараах `check-status` скрипттэй ижил), зөвхөн өгсөн газруудад.
    app.post("/dev/places-status/refresh", async (req) => {
      const { ids } = z.object({ ids: z.array(z.uuid()).min(1).max(50) }).parse(req.body);
      opts.placeNames.invalidate();
      return opts.placeStatus.refresh({ ids, apply: true });
    });
    app.post("/dev/areas", async (req, reply) => {
      const a = DevArea.parse(req.body);
      await opts.areas.upsert({ ...a, source: "test" });
      opts.areas.invalidate();
      return reply.code(201).send({ ok: true });
    });
  }
}
