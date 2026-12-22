"use client";

import { useRef } from "react";
import { useLang } from "@/lib/i18n";
import type { Point } from "@/lib/limits";
import { type Loc, useLocation } from "@/lib/location";
import { applyEvent, ChatHttpError, streamChat, toHistory } from "./stream";
import type { ChatEvent, Msg } from "./types";
import type { ChatStore } from "./use-chat-store";

/**
 * Газрын жагсаалтын "аль байршлаас" тэмдэг. Хадгалсан chat-д үлддэг дотоод утга тул хэлээс хамаарахгүй;
 * харуулахдаа `components/chat/message.tsx` орчуулна. Бусад утга нь газрын нэр.
 */
export const WHERE_GPS = "таны байршил";
export const WHERE_CENTER = "хотын төв";
export const WHERE_PICKED = "зураг дээр сонгосон цэг";
export const WHERE_TYPED = "бичсэн газар";

function whereLabel(loc: Loc | null): string {
  if (!loc || loc.source === "default") return WHERE_CENTER;
  if (loc.source === "chat") return loc.label ?? WHERE_TYPED;
  return loc.source === "manual" ? WHERE_PICKED : WHERE_GPS;
}

/** Асуулт илгээх, тасарсан хариуг дахин асуух. */
export function useSend(chat: ChatStore, token: string | null) {
  const { locate, freshen, setFromChat } = useLocation();
  const { lang, t } = useLang();
  const askedLocation = useRef(false);

  /** GPS 5 минутаас хуучин бол шинэчилнэ; байршилгүй бол нэг удаа асууна (татгалзвал хотын төвөөр хайна). */
  async function currentLocation(): Promise<Loc | null> {
    const fresh = await freshen();
    if (fresh.source !== "default") return fresh;
    if (askedLocation.current) return null;
    askedLocation.current = true;
    return locate();
  }

  /** `at`: сонголтын товчоор яг заасан цэг. `base`: түүхийн аль хэсгээс үргэлжлүүлэх (анхдагч: бүгд). */
  async function send(text: string, at?: Point & { label: string }, base: Msg[] = chat.msgs) {
    const content = text.trim();
    if (!content || chat.busy || !token) return;
    const question: Msg = { id: chat.nextId(), role: "user", text: content };
    const botId = chat.nextId();
    chat.setMsgs([...base, question, { id: botId, role: "assistant", text: "", pending: true }]);
    const abort = chat.beginStream(botId);
    chat.setBusy(true);

    const loc = at ? null : await currentLocation();
    let where = at?.label ?? whereLabel(loc);
    const update = (fn: (m: Msg) => Msg) => chat.setMsgs((all) => all.map((m) => (m.id === botId ? fn(m) : m)));
    const onEvent = (e: ChatEvent) => {
      if (e.t === "location_set") {
        setFromChat(e.lat, e.lng, e.label);
        where = e.label;
        return;
      }
      const from = where;
      update((m) => applyEvent(m, e, from));
    };
    const fail = (v: string) => onEvent({ t: "text", v });

    try {
      const messages = toHistory([...base, question]);
      await streamChat({ token, messages, location: at ?? loc, lang, signal: abort.signal }, onEvent);
    } catch (err) {
      if (abort.signal.aborted) return; // хуудаснаас гарсан: тасарсныг use-chat-store хадгалсан
      if (!(err instanceof ChatHttpError)) fail(t.error.network);
      else if (err.status === 429) fail(t.errors.chat_rate_limited);
      else fail(t.error.chat);
    } finally {
      chat.endStream(botId);
      if (!abort.signal.aborted) {
        update((m) => ({ ...m, pending: false }));
        chat.setBusy(false);
      }
    }
  }

  /** Тасарсан хариуг дахин асуух: тасарсан асуулт-хариуг хасаад ижил асуултыг илгээнэ. */
  function retry(botId: number) {
    const i = chat.msgs.findIndex((m) => m.id === botId);
    const question = i > 0 ? chat.msgs[i - 1] : undefined;
    if (question?.role === "user") void send(question.text, undefined, chat.msgs.slice(0, i - 1));
  }

  return { send, retry };
}
