import { detectSubtype } from "../../lexicon/intents.js";
import { type ProductCategory, productCategory } from "../../lexicon/products.js";
import type { CatalogService } from "../catalog/service.js";
import type { PlacesService } from "../places/service.js";
import type { ReviewsService } from "../reviews/service.js";
import type { SearchPlaces, SearchProducts, Suggestion } from "./types.js";

// Chat модуль places, reviews, catalog модулийг зөвхөн эндхийн хоёр функцээр харна (types.ts-ийн interface).

const RADIUS_M = 5_000;
const RADIUS_OPEN24_M = 10_000; // 24 цагийн газар цөөн тул илүү холоос хайна
const RATING_POOL = 30; // үнэлгээгээр эрэмбэлэхэд эхлээд ойрын хэдэн газрыг авах
const REVIEW_SNIPPET_CHARS = 200;

export function createPlaceSearch(places: PlacesService, reviews: ReviewsService): SearchPlaces {
  return async ({ location, category, query, subtype, open24, sort, limit = 5 }) => {
    // Claude "supplement", "шүдний" гэх мэт төрлийг query-гаар өгвөл нэрээр биш OSM төрлөөр (kind) хайна.
    const typed = !subtype && query && category ? detectSubtype(query, category) : null;
    const found = await places.nearby({
      ...location,
      category,
      query: typed ? undefined : query,
      subtype: typed ?? subtype,
      open24,
      radiusM: open24 ? RADIUS_OPEN24_M : RADIUS_M,
      limit: sort === "rating" ? RATING_POOL : limit + 5,
    });
    const stats = await reviews.stats(found.map((p) => p.id));
    const items: Suggestion[] = found.map((p) => ({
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
      verified: p.verified ?? false,
      phone: p.phone ?? null,
    }));
    if (sort === "rating") {
      items.sort((a, b) => (b.rating?.avg ?? 0) - (a.rating?.avg ?? 0) || (a.distanceM ?? 0) - (b.distanceM ?? 0));
    }
    return items.slice(0, limit);
  };
}

export function createProductSearch(catalog: CatalogService, reviews: ReviewsService): SearchProducts {
  /** Зөвхөн review-тэй бараа, үнэлгээгээр эрэмбэлсэн. */
  const rated = async (category: ProductCategory | undefined, q: string | undefined) => {
    const found = await catalog.search({ category, q, limit: 100 });
    const stats = await reviews.stats(found.map((p) => p.id));
    return found
      .flatMap((p) => {
        const rating = stats.get(p.id);
        return rating ? [{ ...p, rating }] : [];
      })
      .sort((a, b) => b.rating.avg - a.rating.avg || b.rating.count - a.rating.count);
  };

  return async ({ category, query, limit = 5 }) => {
    const q = query?.trim() || undefined;
    let items = await rated(category, q);
    // Claude "нүүрний тос" гэх мэт ерөнхий төрлийн үгийг query-д өгдөг: нэрээр олдохгүй бол
    // ангиллаар (өгсөн эсвэл query-оос таньсан) дахин хайна (INCIDENTS 2026-12-19).
    if (!items.length && q) {
      const fallback = category ?? productCategory(q) ?? undefined;
      if (fallback) items = await rated(fallback, undefined);
    }
    return Promise.all(
      items.slice(0, limit).map(async (p) => ({
        ...p,
        reviews: (await reviews.feed({ placeId: p.id, limit: 3 })).map((r) => ({
          rating: r.rating,
          body: r.body.slice(0, REVIEW_SNIPPET_CHARS),
        })),
      })),
    );
  };
}
