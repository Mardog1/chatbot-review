import { CATEGORIES, type Category, PRODUCT_CATEGORIES, type ProductCategory } from "./categories";
import type { Messages } from "./i18n/mn";

/** Сонирхлын сэдэв (decision 0017): газрын ангилал ("food") эсвэл барааны ангилал ("product:skincare"). */
export type Topic = { id: string; emoji: string } & (
  | { place: Category; product?: undefined }
  | { place?: undefined; product: keyof Messages["topicProductQ"] }
);

export const topicName = (topic: Topic, t: Messages) =>
  topic.product ? t.productCategory[topic.product] : t.category[topic.place];
/** Chat дээр барааны сэдвийг "(бараа)" гэж ялгаж харуулна. */
export const topicLabel = (topic: Topic, t: Messages) =>
  topic.product ? t.chat.productTopic(topicName(topic, t)) : topicName(topic, t);
/** Chat-д илгээх асуулт: дүрмээр (Claude-гүй) зөв ангилалд очдог эсэхийг apps/api/test/i18n.test.ts шалгана. */
export const topicQuestion = (topic: Topic, t: Messages) =>
  topic.product ? t.topicProductQ[topic.product] : t.topicPlaceQ[topic.place];

export const PLACE_TOPICS: Topic[] = CATEGORIES.map((c) => ({ id: c.id, emoji: c.emoji, place: c.id }));
const hasTopic = (id: ProductCategory): id is keyof Messages["topicProductQ"] => id !== "other";
export const PRODUCT_TOPICS: Topic[] = PRODUCT_CATEGORIES.flatMap((c) =>
  hasTopic(c.id) ? [{ id: `product:${c.id}`, emoji: c.emoji, product: c.id }] : [],
);
const ALL = new Map([...PLACE_TOPICS, ...PRODUCT_TOPICS].map((topic) => [topic.id, topic]));

export const topicMeta = (id: string): Topic | undefined => ALL.get(id);

export interface Interests {
  chosen: string[];
  suggested: string[];
  personalize: boolean;
}
