// Очсоны дараа "Нээлттэй байсан уу?" (decision 0028, 3-р давхарга). Chat-аас газрын карт нээсэн эсвэл залгасан газрыг
// browser-т л тэмдэглэнэ (серверт явуулахгүй); хэдэн цагийн дараа chat руу буцахад нэгийг нь асууна. Хариу нь газрын
// "ажиллаж байна / хаагдсан" мэдэгдэл болж баталгаатай дохиог тэжээнэ.
import { VISIT_ASK_AFTER_MS, VISIT_ASK_MAX_MS } from "./limits";
import { readJson, writeJson } from "./storage";

const KEY = "visit-ask";
const MAX_ITEMS = 10;

export interface Visit {
  id: string;
  name: string;
  at: number;
}

const fresh = (list: Visit[], now: number) => list.filter((v) => now - v.at <= VISIT_ASK_MAX_MS);

/** Chat-аас газар нээх/залгах үед. Ижил газрыг дахин нээвэл цагийг шинэчилнэ. */
export function rememberVisit(place: { id: string; name: string }, now = Date.now()): void {
  const list = fresh(readJson<Visit[]>(KEY) ?? [], now).filter((v) => v.id !== place.id);
  writeJson(KEY, [{ id: place.id, name: place.name, at: now }, ...list].slice(0, MAX_ITEMS));
}

/** Асуух цаг нь болсон хамгийн сүүлийн газар. */
export function dueVisit(now = Date.now()): Visit | null {
  return fresh(readJson<Visit[]>(KEY) ?? [], now).find((v) => now - v.at >= VISIT_ASK_AFTER_MS) ?? null;
}

/** Хариулсан эсвэл "очоогүй" гэсэн газрыг дахин асуухгүй. */
export function forgetVisit(id: string): void {
  writeJson(
    KEY,
    (readJson<Visit[]>(KEY) ?? []).filter((v) => v.id !== id),
  );
}
