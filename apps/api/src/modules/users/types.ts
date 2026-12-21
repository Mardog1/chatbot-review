import type { SignalKind } from "./interests.js";

/** Бусад модуль хэрэглэгчийн сонирхлын дохиог зөвхөн энэ interface-ээр дамжуулна (users schema-д шууд хандахгүй).
 *  Хүлээхгүй, алдаа шидэхгүй: үндсэн хүсэлтэд нөлөөлөхгүй. */
export type OnInterest = (accountId: string, topics: string[], kind: SignalKind) => void;
