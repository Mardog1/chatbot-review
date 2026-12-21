import type { ProductCategory } from "@/lib/categories";
import type { Point } from "@/lib/limits";
import type { Place, Product } from "@/lib/types";

export type Choice = Point & { label: string };

/** Ботын хариултын хэсэг; ирсэн дарааллаар харуулна. */
export type Part =
  | { kind: "text"; v: string }
  | { kind: "places"; items: Place[]; where?: string; at?: number }
  | { kind: "choices"; items: Choice[] }
  | { kind: "ask" }
  | { kind: "products"; items: Product[] }
  | { kind: "product_review"; category?: ProductCategory | null }
  | { kind: "confirm"; label: string; done?: boolean }
  | { kind: "emergency"; number: string };

export interface Msg {
  id: number;
  role: "user" | "assistant";
  /** Түүхэнд илгээх бүтэн текст. */
  text: string;
  parts?: Part[];
  reviewAsk?: boolean;
  source?: string;
  pending?: boolean;
  /** Хариу бичигдэж дуусахаас өмнө хуудаснаас гарсан: "Дахин асуух" товч харуулна. */
  cut?: boolean;
}

/** API-ийн NDJSON мөр (apps/api/src/modules/chat/types.ts-ийн ChatEvent-тэй ижил байх ёстой). */
export type ChatEvent =
  | { t: "meta"; source: string; reason?: string }
  | { t: "text"; v: string }
  | { t: "places"; items: Place[] }
  | { t: "review_ask" }
  | { t: "location_set"; lat: number; lng: number; label: string }
  | { t: "location_choices"; items: Choice[] }
  | { t: "emergency"; number: string }
  | { t: "location_ask" }
  | { t: "products"; items: Product[] }
  | { t: "product_review"; category?: ProductCategory | null }
  | { t: "error"; code: string }
  | { t: "done" };

/** Claude-гүй, browser дотор зохиосон ботын мессеж. */
export const localBotMsg = (id: number, text: string, extra: Part[] = []): Msg => ({
  id,
  role: "assistant",
  text,
  parts: [{ kind: "text", v: text }, ...extra],
  source: "rules",
});

/** "Байршил зөв үү?" асуултын хариу товчнууд. */
export const YES = "Тийм";
export const NO = "Үгүй";
