"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { type ArchivedChat, loadArchive, pushArchive, saveArchive } from "@/lib/chat-archive";
import { CHAT_TTL_MS } from "@/lib/limits";
import { readJson, removeKey, writeJson } from "@/lib/storage";
import type { Msg } from "./types";

// Chat-ын түүх: серверт хадгалахгүй (0007), зөвхөн энэ browser-ийн localStorage-д, сүүлийн мессежээс хойш 24 цаг
// (CHAT_TTL_MS). Газрын хуудас руу ороод буцах, tab хаагаад нээхэд үлдэнэ; logout, "Шинэ chat", хугацаа дуусахад устана.

const MAX_SAVED = 40;
type SavedChat = { savedAt: number; msgs: Msg[] };

export const askedKey = (storeKey: string) => `${storeKey}:asked`;

const finished = (msgs: Msg[]) => msgs.filter((m) => !m.pending).slice(-MAX_SAVED);

/**
 * Хадгалах шаардлагатай өөрчлөлт гарсныг таних тэмдэг. Claude-ийн хариу хэсэг хэсгээр ирдэг тул сүүлийн мессежийн
 * текстийн урт, хэсгийн тоо ч орно (өмнө нь хариу таслагдаж хадгалагддаг байсан, INCIDENTS 2026-12-20).
 */
function signature(msgs: Msg[]): string {
  const last = msgs[msgs.length - 1];
  if (!last) return "";
  return [msgs.length, last.id, last.text.length, last.parts?.length ?? 0, last.cut ? 1 : 0].join(":");
}

/** Хадгалсан идэвхтэй chat. Хугацаа нь дууссан бол устгаад "expired". */
function loadActive(storeKey: string): SavedChat | "expired" | null {
  const saved = readJson<SavedChat>(storeKey);
  if (!saved || Date.now() - saved.savedAt <= CHAT_TTL_MS) return saved;
  removeKey(storeKey);
  removeKey(askedKey(storeKey));
  return "expired";
}

/** Идэвхтэй chat ба "Сүүлийн chat-ууд". `storeKey` нь хэрэглэгч бүрт өөр; нэвтрээгүй бол null. */
export function useChatStore(storeKey: string | null) {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [busy, setBusy] = useState(false);
  const [restored, setRestored] = useState(false);
  const [archive, setArchive] = useState<ArchivedChat<Msg>[]>([]);
  const lastId = useRef(0);
  const savedSignature = useRef("");
  const msgsRef = useRef<Msg[]>([]);
  msgsRef.current = msgs;
  const stream = useRef<{ botId: number; abort: AbortController } | null>(null);

  const nextId = useCallback(() => ++lastId.current, []);

  useEffect(() => {
    if (!storeKey) return;
    setArchive(loadArchive<Msg>(storeKey));
    const saved = loadActive(storeKey);
    if (saved && saved !== "expired" && saved.msgs?.length) {
      setMsgs(saved.msgs);
      lastId.current = Math.max(...saved.msgs.map((m) => m.id));
      // 24 цагийг сүүлийн мессежээс тоолно: сэргээх нь "шинэ мессеж" биш.
      savedSignature.current = signature(finished(saved.msgs));
    }
    setRestored(true);
  }, [storeKey]);

  useEffect(() => {
    if (!storeKey || !restored) return;
    const done = finished(msgs);
    if (!done.length) removeKey(storeKey);
    else if (signature(done) !== savedSignature.current) writeJson(storeKey, { savedAt: Date.now(), msgs: done });
    savedSignature.current = signature(done);
  }, [msgs, storeKey, restored]);

  // Хариу бичигдэж байхад газар руу орох, хуудсыг хаах: дуусаагүй хариуг "тасарсан" гэж тэмдэглэн хадгална.
  // Буцаж ирэхэд асуулт ба хэсэгчилсэн хариу үлдэж, "Дахин асуух" товч гарна.
  useEffect(() => {
    if (!storeKey) return;
    const interrupt = () => {
      const current = stream.current;
      if (!current) return;
      stream.current = null;
      current.abort.abort();
      const list = msgsRef.current
        .map((m) => (m.id === current.botId ? { ...m, pending: false, cut: true } : m))
        .slice(-MAX_SAVED);
      writeJson(storeKey, { savedAt: Date.now(), msgs: list });
      // Browser-ын "буцах" кэшээс (bfcache) сэргэвэл товч гацахгүй.
      setMsgs(list);
      setBusy(false);
    };
    window.addEventListener("pagehide", interrupt);
    return () => {
      window.removeEventListener("pagehide", interrupt);
      interrupt();
    };
  }, [storeKey]);

  // Хуудас нээлттэй байхад ч 24 цаг өнгөрвөл цэвэрлэнэ.
  useEffect(() => {
    if (!storeKey) return;
    const timer = setInterval(() => {
      if (loadActive(storeKey) === "expired") setMsgs([]);
    }, 60_000);
    return () => clearInterval(timer);
  }, [storeKey]);

  /** Идэвхтэй chat-ыг солино. Хадгалсан цагийг хэвээр үлдээнэ (24 цаг сүүлийн мессежээс). */
  const replaceActive = (key: string, list: Msg[], savedAt: number) => {
    if (list.length) writeJson(key, { savedAt, msgs: list });
    else removeKey(key);
    savedSignature.current = signature(list);
    setMsgs(list);
  };
  const archiveActive = (key: string) =>
    setArchive(pushArchive(key, finished(msgs), readJson<SavedChat>(key)?.savedAt ?? Date.now()));

  return {
    msgs,
    setMsgs,
    busy,
    setBusy,
    restored,
    archive,
    nextId,
    /** Ботын хариуны урсгал эхэллээ: хуудаснаас гарвал энэ controller-оор тасална. */
    beginStream(botId: number): AbortController {
      const abort = new AbortController();
      stream.current = { botId, abort };
      return abort;
    },
    endStream(botId: number) {
      if (stream.current?.botId === botId) stream.current = null;
    },
    /** Шинэ chat. `keep` бол одоогийнхыг жагсаалтад хадгална. */
    startNew(keep: boolean) {
      if (!storeKey) return;
      if (keep) archiveActive(storeKey);
      replaceActive(storeKey, [], Date.now());
    },
    /** Хадгалсан chat-ыг нээнэ. Одоогийн chat алга болохгүй, жагсаалт руу шилжинэ. */
    openArchived(id: string) {
      const target = archive.find((c) => c.id === id);
      if (!storeKey || !target) return;
      saveArchive(
        storeKey,
        archive.filter((c) => c.id !== id),
      );
      archiveActive(storeKey);
      lastId.current = Math.max(lastId.current, ...target.msgs.map((m) => m.id));
      replaceActive(storeKey, target.msgs, target.savedAt);
    },
    deleteArchived(id: string) {
      if (!storeKey) return;
      const rest = archive.filter((c) => c.id !== id);
      saveArchive(storeKey, rest);
      setArchive(rest);
    },
  };
}

export type ChatStore = ReturnType<typeof useChatStore>;
