import { emergencyKind } from "@/lib/emergency";
import { CHAT_TTL_MS } from "@/lib/limits";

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
  try {
    const all = JSON.parse(localStorage.getItem(key(storeKey)) ?? "[]") as ArchivedChat<M>[];
    const fresh = all.filter((c) => Date.now() - c.savedAt <= CHAT_TTL_MS);
    if (fresh.length !== all.length) saveArchive(storeKey, fresh);
    // Хуучин дүрмээр хадгалсан гарчгийг ("Үгүй") шинэ дүрмээр дахин гаргана.
    return fresh.map((c) => ({ ...c, title: chatTitle(c.msgs as { role: string; text: string }[]) }));
  } catch {
    return [];
  }
}

export function saveArchive<M>(storeKey: string, list: ArchivedChat<M>[]) {
  try {
    if (list.length) localStorage.setItem(key(storeKey), JSON.stringify(list.slice(0, MAX_ARCHIVED)));
    else localStorage.removeItem(key(storeKey));
  } catch {}
}

/**
 * Chat-ын гарчиг: ярианы сэдэв (эзэмшигч 2026-12-21: "Үгүй" гэсэн гарчигтай chat гарч байсан).
 * Байршлын хариу ("Тийм", "Үгүй", "📍 ...", "...д байна", "байршил буруу") болон богино хариуг алгасаж,
 * хэрэглэгчийн эхний жинхэнэ асуултыг товчилж авна. Олдохгүй бол "Байршил тохируулсан".
 */
const SKIP = /^(тийм|үгүй|за|ok|ок|болно|үгүй ээ|тийм ээ|yes|no)[.!]*$/i;
// JS-ийн \b кирилл үсэгт ажилладаггүй тул зайгаар хязгаарлана. "хаана байна" нь асуулт, байршил биш.
const LOCATION_ONLY = /(байршил|(^|\s)(байна|байгаа|орчим|ойролцоо)\.?$|хороолол[д]?\.?$)/i;
const QUESTION = /(хаана|хаа|аль|ямар|юу)/i;
const FILLER = /^(би |надад |сайн байна уу[,!.]?\s*)/i;
export function chatTitle(msgs: { role: string; text: string }[]): string {
  const users = msgs
    .filter((m) => m.role === "user")
    .map((m) => m.text.trim())
    .filter(Boolean);
  // Яаралтай/хямралын яриаг гарчигт давтахгүй (AI-аар танигдсан бол ботын хариугаар мэднэ).
  if (
    users.some((t) => emergencyKind(t)) ||
    msgs.some((m) => m.role !== "user" && /руу шууд залга|ганцаараа биш/.test(m.text))
  )
    return "Яаралтай тусламж";
  const topic = users.find(
    (t) => !SKIP.test(t) && !t.startsWith("📍") && (QUESTION.test(t) || !LOCATION_ONLY.test(t)) && t.length >= 3,
  );
  if (!topic) return "Байршил тохируулсан";
  let t = topic
    .replace(FILLER, "")
    .replace(/[?？!.]+$/, "")
    .trim();
  t = t.charAt(0).toUpperCase() + t.slice(1);
  return t.length > 40 ? `${t.slice(0, 39)}…` : t;
}

/** Хуучин chat-ыг жагсаалтын эхэнд нэмнэ (хамгийн шинэ нь дээр). */
export function pushArchive<M extends { role: string; text: string }>(
  storeKey: string,
  msgs: M[],
  savedAt = Date.now(),
): ArchivedChat<M>[] {
  const list = loadArchive<M>(storeKey);
  if (!msgs.some((m) => m.role === "user")) return list;
  const next = [
    { id: `${savedAt}-${Math.random().toString(36).slice(2, 8)}`, title: chatTitle(msgs), savedAt, msgs },
    ...list,
  ];
  saveArchive(storeKey, next);
  return next.slice(0, MAX_ARCHIVED);
}
