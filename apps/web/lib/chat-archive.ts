import { isYesNo } from "@/lib/chat/types";
import { emergencyKind } from "@/lib/emergency";
import { DICTIONARIES } from "@/lib/i18n/dictionaries";
import type { Messages } from "@/lib/i18n/mn";
import { CHAT_TTL_MS } from "@/lib/limits";
import { readJson, removeKey, writeJson } from "@/lib/storage";

// Хадгалсан (өмнөх) chat-ууд: серверт биш, зөвхөн энэ browser-ийн localStorage-д (decision 0007, 0011).
// Идэвхтэй chat шиг 24 цагийн дүрэмтэй: сүүлийн мессежээс хойш CHAT_TTL_MS өнгөрвөл устана.

export interface ArchivedChat<M> {
  id: string;
  title: string;
  savedAt: number;
  msgs: M[];
}

export const MAX_ARCHIVED = 20;
const key = (storeKey: string) => `${storeKey}:archive`;

export function loadArchive<M>(storeKey: string): ArchivedChat<M>[] {
  const all = readJson<ArchivedChat<M>[]>(key(storeKey));
  if (!Array.isArray(all)) return [];
  const fresh = all.filter((c) => Date.now() - c.savedAt <= CHAT_TTL_MS);
  if (fresh.length !== all.length) saveArchive(storeKey, fresh);
  // Хуучин дүрмээр хадгалсан гарчгийг ("Үгүй") шинэ дүрмээр дахин гаргана.
  return fresh.map((c) => ({ ...c, title: chatTitle(c.msgs as TitleMsg[]) }));
}

export function saveArchive<M>(storeKey: string, list: ArchivedChat<M>[]) {
  if (list.length) writeJson(key(storeKey), list.slice(0, MAX_ARCHIVED));
  else removeKey(key(storeKey));
}

interface TitleMsg {
  role: string;
  text: string;
  parts?: { kind: string }[];
}
/** Хэлээс хамаарахгүй дотоод гарчиг; `displayTitle` орчуулна. */
const EMERGENCY = "@emergency";
const LOCATION = "@location";
export const displayTitle = (title: string, t: Messages) =>
  title === EMERGENCY ? t.chat.titleEmergency : title === LOCATION ? t.chat.titleLocation : title;

/**
 * Chat-ын гарчиг: ярианы сэдэв (эзэмшигч 2026-12-21: "Үгүй" гэсэн гарчигтай chat гарч байсан).
 * Байршлын хариу ("Тийм", "Үгүй", "📍 ...", "...д байна", "байршил буруу") болон богино хариуг алгасаж,
 * хэрэглэгчийн эхний жинхэнэ асуултыг товчилж авна. Олдохгүй бол LOCATION.
 */
const SKIP = /^(тийм|үгүй|за|ok|ок|болно|үгүй ээ|тийм ээ|yes|no)[.!]*$/i;
// JS-ийн \b кирилл үсэгт ажилладаггүй тул зайгаар хязгаарлана. "хаана байна" нь асуулт, байршил биш.
const LOCATION_ONLY = /(байршил|(^|\s)(байна|байгаа|орчим|ойролцоо)\.?$|хороолол[д]?\.?$)/i;
/** Гадаад хэлээр зөвхөн байршлаа хэлсэн: "I'm near X", "Xの近くにいます", "我在X附近", "X 근처에 있어요". */
const FOREIGN_LOCATION =
  /^(i'?m|i am|we'?re|we are) (now )?(near|in|at|around|by|close to|next to)\b|に(いま|居ま)す。?$|^我在(?!找).*(附近|旁[边邊]|[这這那][里裡边邊])$|(근처|주변|옆|앞)?에 있어요\.?$/i;
const FIX_LOCATION = new Set(Object.values(DICTIONARIES).map((t) => t.suggest.pool.wrongLocation));
const QUESTION = /(хаана|хаа|аль|ямар|юу|where|どこ|哪|어디|\?|？)/i;
const CJK = /[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/;
const locationOnly = (s: string) => LOCATION_ONLY.test(s) || FOREIGN_LOCATION.test(s) || FIX_LOCATION.has(s);
const FILLER = /^(би |надад |сайн байна уу[,!.]?\s*)/i;
export function chatTitle(msgs: TitleMsg[]): string {
  const users = msgs
    .filter((m) => m.role === "user")
    .map((m) => m.text.trim())
    .filter(Boolean);
  // Яаралтай/хямралын яриаг гарчигт давтахгүй (AI-аар танигдсан бол ботын хариун дахь залгах товчоор мэднэ).
  if (users.some((t) => emergencyKind(t)) || msgs.some((m) => m.parts?.some((p) => p.kind === "emergency")))
    return EMERGENCY;
  const topic = users.find(
    (t) =>
      !SKIP.test(t) &&
      !isYesNo(t) &&
      !t.startsWith("📍") &&
      (QUESTION.test(t) || !locationOnly(t)) &&
      t.length >= (CJK.test(t) ? 2 : 3),
  );
  if (!topic) return LOCATION;
  let t = topic
    .replace(FILLER, "")
    .replace(/[?？!.]+$/, "")
    .trim();
  t = t.charAt(0).toUpperCase() + t.slice(1);
  return t.length > 40 ? `${t.slice(0, 39)}…` : t;
}

/** Хуучин chat-ыг жагсаалтын эхэнд нэмнэ (хамгийн шинэ нь дээр). */
export function pushArchive<M extends TitleMsg>(storeKey: string, msgs: M[], savedAt = Date.now()): ArchivedChat<M>[] {
  const list = loadArchive<M>(storeKey);
  if (!msgs.some((m) => m.role === "user")) return list;
  const next = [
    { id: `${savedAt}-${Math.random().toString(36).slice(2, 8)}`, title: chatTitle(msgs), savedAt, msgs },
    ...list,
  ];
  saveArchive(storeKey, next);
  return next.slice(0, MAX_ARCHIVED);
}
