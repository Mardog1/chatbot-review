import type { Category, ProductCategory } from "./categories";

export interface Rating {
  avg: number;
  count: number;
}
export interface Place {
  id: string;
  name: string;
  category: Category;
  lat: number;
  lng: number;
  address: string | null;
  attribution?: string | null;
  distanceM?: number | null;
  rating: Rating | null;
  open24?: boolean;
  open24Assumed?: boolean;
  phone?: string | null;
  website?: string | null;
  facebook?: string | null;
  /** Мэдээллийн эх сурвалж: "osm", "overture" (газрын хуудсанд). */
  sources?: string[];
  /** Нэвтэрсэн хэрэглэгч хадгалсан эсэх (газрын хуудсанд). */
  saved?: boolean;
  /** Ажиллаж байгаа эсэх (decision 0021). */
  status?: PlaceStatus;
  /** Ажиллаж байгааг батлах дохиотой (decision 0028); false бол "Шалгаагүй" тэмдэг. */
  verified?: boolean;
}
export type PlaceStatus = "open" | "unverified" | "likely_closed" | "closed";
export interface Review {
  id: string;
  placeId: string;
  rating: number;
  body: string;
  author: string;
  anonymous: boolean;
  score: number;
  voted: boolean;
  mine: boolean;
  createdAt: string;
  place?: { id: string; name: string; category: Category } | null;
  targetType?: "place" | "product";
  product?: { id: string; name: string; brand: string | null; category: ProductCategory } | null;
}
export interface Product {
  id: string;
  name: string;
  brand: string | null;
  category: ProductCategory;
  rating: Rating | null;
  reviews?: { rating: number; body: string }[];
}
