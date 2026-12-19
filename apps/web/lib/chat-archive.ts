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
    return fresh;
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

/** Chat-ын гарчиг: хэрэглэгчийн эхний мессеж. */
export function chatTitle(msgs: { role: string; text: string }[]): string {
  const first = msgs.find((m) => m.role === "user")?.text.trim() ?? "Chat";
  return first.length > 40 ? `${first.slice(0, 39)}…` : first;
}

/** Хуучин chat-ыг жагсаалтын эхэнд нэмнэ (хамгийн шинэ нь дээр). */
export function pushArchive<M extends { role: string; text: string }>(storeKey: string, msgs: M[], savedAt = Date.now()): ArchivedChat<M>[] {
  const list = loadArchive<M>(storeKey);
  if (!msgs.some((m) => m.role === "user")) return list;
  const next = [{ id: `${savedAt}-${Math.random().toString(36).slice(2, 8)}`, title: chatTitle(msgs), savedAt, msgs }, ...list];
  saveArchive(storeKey, next);
  return next.slice(0, MAX_ARCHIVED);
}
