import type { Point } from "../../geo.js";
import type { ProductCategory } from "../../lexicon/products.js";
import type { Category } from "../places/service.js";

export interface Suggestion {
  id: string;
  name: string;
  category: Category;
  lat: number;
  lng: number;
  address: string | null;
  distanceM: number | null;
  rating: { avg: number; count: number } | null;
  open24?: boolean;
  open24Assumed?: boolean;
  /** Ажиллаж байгааг батлах дохиотой эсэх (decision 0028). false бол картад "залгаж лавлаарай". */
  verified?: boolean;
  phone?: string | null;
}

export type ChatEvent =
  | { t: "meta"; source: "gate" | "rules" | "llm"; reason?: string }
  | { t: "text"; v: string }
  | { t: "places"; items: Suggestion[] }
  | { t: "review_ask" }
  | { t: "location_set"; lat: number; lng: number; label: string }
  | { t: "location_choices"; items: { label: string; lat: number; lng: number }[] }
  | { t: "location_ask" }
  | { t: "products"; items: ProductSuggestion[] }
  | { t: "product_review"; category?: ProductCategory | null }
  | { t: "emergency"; number: string }
  | { t: "error"; code: string }
  | { t: "done" };

export type Location = Point;

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

/** Газар хайх interface (places + reviews модулийг chat шууд мэдэхгүй). */
export type SearchPlaces = (opts: {
  location: Location;
  category?: Category;
  query?: string;
  /** Ангилал доторх дэд төрөл: зөвхөн тохирох газрууд (олдохгүй бол rules.ts бүх ангиллаас хайж, тэгж хэлнэ). */
  subtype?: { kinds: string[]; names: string[] };
  /** Зөвхөн 24 цаг ажилладаг газрууд. */
  open24?: boolean;
  sort?: "distance" | "rating";
  limit?: number;
}) => Promise<Suggestion[]>;

/** Хэрэглэгчийн бичсэн газрын нэрээс байршил олох interface (places модуль хэрэгжүүлнэ). */
export type ResolveArea = (spans: { key: string; from: number; to: number }[]) => Promise<{
  hits: { label: string; lat: number; lng: number; district?: boolean }[];
  span: { from: number; to: number };
} | null>;

export interface ProductSuggestion {
  id: string;
  name: string;
  brand: string | null;
  category: ProductCategory;
  rating: { avg: number; count: number } | null;
  /** Манай хэрэглэгчдийн бодит review-ээс хэдэн мөр (Claude иш татахад). */
  reviews: { rating: number; body: string }[];
}

/** Бараа хайх interface (catalog + reviews модулийг chat шууд мэдэхгүй). Зөвхөн review-тэй барааг буцаана. */
export type SearchProducts = (opts: {
  category?: ProductCategory;
  query?: string;
  limit?: number;
}) => Promise<ProductSuggestion[]>;
