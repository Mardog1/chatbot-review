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
}

export type ChatEvent =
  | { t: "meta"; source: "gate" | "rules" | "llm"; reason?: string }
  | { t: "text"; v: string }
  | { t: "places"; items: Suggestion[] }
  | { t: "review_ask" }
  | { t: "location_set"; lat: number; lng: number; label: string }
  | { t: "location_choices"; items: { label: string; lat: number; lng: number }[] }
  | { t: "location_ask" }
  | { t: "error"; code: string }
  | { t: "done" };

export interface Location {
  lat: number;
  lng: number;
}

/** Газар хайх interface (places + reviews модулийг chat шууд мэдэхгүй). */
export type SearchPlaces = (opts: {
  location: Location;
  category?: Category;
  query?: string;
  sort?: "distance" | "rating";
  limit?: number;
}) => Promise<Suggestion[]>;

/** Хэрэглэгчийн бичсэн газрын нэрээс байршил олох interface (places модуль хэрэгжүүлнэ). */
export type ResolveArea = (
  spans: { key: string; from: number; to: number }[],
) => Promise<{ hits: { label: string; lat: number; lng: number; district?: boolean }[]; span: { from: number; to: number } } | null>;
