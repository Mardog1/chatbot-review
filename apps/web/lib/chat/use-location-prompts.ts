"use client";

import { useEffect, useRef } from "react";
import { distanceM, MOVED_M, type Point, RECONFIRM_MS } from "@/lib/limits";
import { type Loc, useLocation } from "@/lib/location";
import { readJson, writeJson } from "@/lib/storage";
import { localBotMsg, type Msg, NO, type Part, YES } from "./types";
import { askedKey, type ChatStore } from "./use-chat-store";

/** GPS үүнээс нарийн бол "зөв үү?" гэж асуухгүй. */
const PRECISE_M = 1500;
/** Саяхан бичсэн/сонгосон байршлыг GPS-тэй харьцуулж эргэлзэхгүй хугацаа. */
const TRUST_CHOSEN_MS = 10 * 60_000;
const CHECK_EVERY_MS = 60_000;
/** Байршилгүй үед асуусныг тэмдэглэх утга (бодит цэг биш). */
const ASKED_WITHOUT_GPS: Point = { lat: 0, lng: 0 };

const toPoint = (p: Point): Point => ({ lat: p.lat, lng: p.lng });

/** Цэгийн ойролцоох танигдах нэр ("1-р хороолол"); олдохгүй, алдаа гарвал null. */
async function areaName(p: Point): Promise<string | null> {
  try {
    const res = await fetch(`/api/places/where?lat=${p.lat}&lng=${p.lng}`);
    if (!res.ok) return null;
    return ((await res.json()) as { area: { name: string } | null }).area?.name ?? null;
  } catch {
    return null;
  }
}

/** Сүүлийн мессеж нь хариулт хүлээсэн байршлын асуулт эсэх. */
function hasOpenQuestion(msgs: Msg[]): boolean {
  const last = msgs[msgs.length - 1];
  return Boolean(last?.parts?.some((p) => (p.kind === "confirm" && !p.done) || p.kind === "choices"));
}

/**
 * Chat доторх байршлын асуултууд (дүрмээр, Claude-гүй; decision 0010, 0011).
 * 1. Chat нээгдэхэд нэг удаа: GPS ойролцоо бол "Та X орчим байна уу?", байхгүй бол "хаана байгаагаа бичнэ үү".
 * 2. Ярианы дундуур: хэрэглэгч хөдөлсөн эсвэл байршил хуучирсан бол дахин лавлана. Таамаглаж солихгүй.
 */
export function useLocationPrompts(storeKey: string | null, chat: ChatStore) {
  const { loc, ready, outside, peekGps, touch } = useLocation();
  const { msgs, setMsgs, nextId, restored } = chat;
  const hasMsgs = msgs.length > 0;

  useEffect(() => {
    if (!storeKey || !restored || !ready || hasMsgs) return;
    if (loc.source === "manual" || loc.source === "chat") return;
    const key = askedKey(storeKey);
    const asked = readJson<Point>(key);
    const say = (text: string, extra: Part[]) => setMsgs((m) => (m.length ? m : [localBotMsg(nextId(), text, extra)]));

    if (loc.source === "default") {
      if (asked?.lat === ASKED_WITHOUT_GPS.lat) return;
      writeJson(key, ASKED_WITHOUT_GPS);
      say(`Таны байршил унтраалттай байна. Та хаана байгаагаа chat-аар бичнэ үү (жишээ нь: "1-р хороололд байна").`, [
        { kind: "ask" },
      ]);
      return;
    }
    if (asked && distanceM(asked, loc) < MOVED_M) return;
    if (outside) {
      say(
        'Та Улаанбаатараас гадна байгаа бололтой. Одоогоор зөвхөн Улаанбаатарын газрууд байгаа. Хотын аль хэсэгт хайхаа бичнэ үү (жишээ нь: "Хархорин зах орчим"), хаана байгаагаа мэдвэл тэр орчмоос хайна.',
        [{ kind: "ask" }],
      );
      writeJson(key, toPoint(loc));
      return;
    }
    // GPS-ээр нарийн тодорхойлогдсон бол дахин асуухгүй (эзэмшигч 2026-12-21: "location-оо заагаад chat руу ороход
    // дахин асууж байна"). Байршил дээд талын товчид харагдаж, тэндээс сольж болно.
    if ((loc.accuracyM ?? 0) <= PRECISE_M) {
      writeJson(key, toPoint(loc));
      return;
    }
    let cancelled = false;
    void areaName(loc).then((name) => {
      if (cancelled) return;
      const question = name ? `Та ${name} орчим байна уу?` : "Таны байршлыг тодорхойллоо. Зөв үү?";
      say(`${question} (Байршил ойролцоо тодорхойлогдсон тул шалгая.)`, [
        { kind: "confirm", label: name ?? "тодорхойлсон байршил" },
      ]);
    });
    return () => {
      cancelled = true;
    };
  }, [storeKey, restored, ready, hasMsgs, loc, outside, setMsgs, nextId]);

  const checking = useRef(false);
  const busyRef = useRef(false);
  busyRef.current = chat.busy;
  useEffect(() => {
    if (!storeKey || !restored || !ready || !hasMsgs) return;

    const push = (text: string, extra: Part[]) =>
      setMsgs((all) => {
        const occupied = !all.length || busyRef.current || hasOpenQuestion(all) || all.some((m) => m.pending);
        return occupied ? all : [...all, localBotMsg(nextId(), text, extra)];
      });

    /** GPS 1 км+ хөдөлсөн бол шинэ байршлыг лавлана. */
    const checkGps = async () => {
      const key = askedKey(storeKey);
      const asked = readJson<Point>(key);
      if (!asked || asked.lat === ASKED_WITHOUT_GPS.lat || distanceM(asked, loc) <= MOVED_M) return;
      const name = await areaName(loc);
      writeJson(key, toPoint(loc));
      push(
        name
          ? `Байршил өөрчлөгдсөн бололтой. Та одоо ${name} орчим байна уу?`
          : "Байршил өөрчлөгдсөн бололтой. Шинэ байршлаас хайх уу?",
        [{ kind: "confirm", label: name ?? "шинэ байршил" }],
      );
    };

    /** Бичсэн/сонгосон байршил: GPS-ээс 1 км+ хол бол аль байршлаас хайхыг, 2 цаг+ болсон бол хэвээр эсэхийг асууна. */
    const checkChosen = async (chosen: Loc) => {
      const label = chosen.label ?? "сонгосон байршил";
      const ageMs = Date.now() - (chosen.at ?? 0);
      const offeredKey = `${storeKey}:offered`;
      const id = `${chosen.lat},${chosen.lng}`;
      const gps = await peekGps();
      const farFromGps = gps && ageMs > TRUST_CHOSEN_MS && distanceM(gps, chosen) > MOVED_M;
      if (farFromGps && readJson<string>(offeredKey, "session") !== id) {
        writeJson(offeredKey, id, "session");
        const name = (await areaName(gps)) ?? "GPS-ийн байршил";
        push(`GPS-ээр та ${label}-аас хол байгаа бололтой. Аль байршлаас хайх вэ?`, [
          {
            kind: "choices",
            items: [
              { label: name, ...gps },
              { label, ...toPoint(chosen) },
            ],
          },
        ]);
        return;
      }
      if (ageMs > RECONFIRM_MS) {
        touch(); // дахин дахин асуухгүйн тулд
        push(`Та одоо ч ${label} орчим байна уу?`, [{ kind: "confirm", label }]);
      }
    };

    const check = async () => {
      if (checking.current || busyRef.current) return;
      checking.current = true;
      try {
        if (loc.source === "gps") await checkGps();
        else if (loc.source !== "default") await checkChosen(loc);
      } finally {
        checking.current = false;
      }
    };
    void check();
    const onVisible = () => {
      if (document.visibilityState === "visible") void check();
    };
    document.addEventListener("visibilitychange", onVisible);
    const timer = setInterval(check, CHECK_EVERY_MS);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      clearInterval(timer);
    };
  }, [storeKey, restored, ready, hasMsgs, loc, setMsgs, nextId, peekGps, touch]);

  /** "Та X орчим байна уу?" асуултын Тийм/Үгүй товч. */
  return function answerConfirm(msgId: number, yes: boolean) {
    const reply = yes
      ? "👍 Сайн байна. Юу хайж байна? Жишээ нь: хоол, кофе, шатахуун, эмийн сан."
      : 'Ойлголоо. Та хаана байгаагаа бичнэ үү (жишээ нь: "1-р хороололд байна"), эсвэл доорх товчоор заана уу.';
    const markDone = (m: Msg): Msg =>
      m.id === msgId ? { ...m, parts: m.parts?.map((p) => (p.kind === "confirm" ? { ...p, done: true } : p)) } : m;
    setMsgs((all) => [
      ...all.map(markDone),
      { id: nextId(), role: "user", text: yes ? YES : NO },
      localBotMsg(nextId(), reply, yes ? [] : [{ kind: "ask" }]),
    ]);
    if (!yes || !storeKey) return;
    if (loc.source === "gps") writeJson(askedKey(storeKey), toPoint(loc));
    else touch();
  };
}
