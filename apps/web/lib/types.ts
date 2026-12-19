import type { Category } from "./categories";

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
}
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
}
