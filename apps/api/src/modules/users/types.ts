import type { SignalKind } from "./interests.js";

/** Бусад модуль хэрэглэгчийн сонирхлын дохиог зөвхөн энэ interface-ээр дамжуулна (users schema-д шууд хандахгүй). */
export type OnInterest = (accountId: string, topics: string[], kind: SignalKind) => Promise<void>;
