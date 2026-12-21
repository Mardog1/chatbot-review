import { CATEGORIES, PRODUCT_CATEGORIES } from "./categories";

/**
 * Сонирхлын сэдэв (decision 0017): газрын ангилал ("food") эсвэл барааны ангилал ("product:skincare").
 * q нь chat-д илгээх асуулт: дүрмээр (Claude-гүй) зөв ангилалд очдог эсэхийг шалгасан.
 */
const PLACE_Q: Record<string, string> = {
  food: "Ойрхон хоолны газар",
  cafe: "Ойрхон кофе",
  fuel: "Ойрхон шатахуун",
  beauty: "Ойрхон гоо сайхны салон",
  cinema: "Ойрхон кино театр",
  shop: "Ойрхон дэлгүүр",
  pharmacy: "Ойрхон эмийн сан",
  gym: "Ойрхон фитнесс заал",
  bar: "Ойрхон баар",
  health: "Ойрхон эмнэлэг",
  auto: "Ойрхон авто сервис",
  bank: "Ойрхон банк",
  service: "Ойрхон хими цэвэрлэгээ",
  game: "Ойрхон PC тоглоомын газар",
  karaoke: "Ойрхон караоке",
  leisure: "Ойрхон зугаа цэнгэлийн газар",
};
const PRODUCT_Q: Record<string, string> = {
  skincare: "Нүүрний тос санал болго",
  cosmetics: "Гоо сайхны бараа санал болго",
  haircare: "Шампунь санал болго",
  perfume: "Үнэртэн санал болго",
  household: "Угаалгын нунтаг санал болго",
  electronics: "Ухаалаг цаг санал болго",
  food: "Сүү, тараг санал болго",
};

export interface Topic {
  id: string;
  label: string;
  emoji: string;
  q: string;
  /** Барааны сэдэв: chat дээр "(бараа)" гэж ялгаж харуулна. */
  product?: boolean;
}

export const topicLabel = (t: Topic) => (t.product ? `${t.label} (бараа)` : t.label);

export const PLACE_TOPICS: Topic[] = CATEGORIES.map((c) => ({
  id: c.id,
  label: c.label,
  emoji: c.emoji,
  q: PLACE_Q[c.id]!,
}));
export const PRODUCT_TOPICS: Topic[] = PRODUCT_CATEGORIES.filter((c) => PRODUCT_Q[c.id]).map((c) => ({
  id: `product:${c.id}`,
  label: c.label,
  product: true,
  emoji: c.emoji,
  q: PRODUCT_Q[c.id]!,
}));
const ALL = new Map([...PLACE_TOPICS, ...PRODUCT_TOPICS].map((t) => [t.id, t]));

export const topicMeta = (id: string): Topic | undefined => ALL.get(id);

export interface Interests {
  chosen: string[];
  suggested: string[];
  personalize: boolean;
}
