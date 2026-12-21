"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { GPS_FRESH_MS, type Point } from "./limits";
import { readJson, removeKey, writeJson } from "./storage";

export const UB_CENTER = { lat: 47.9186, lng: 106.9177 };

export const inUb = (l: Point) => l.lat >= 47.5 && l.lat <= 48.3 && l.lng >= 106.4 && l.lng <= 107.6;

export interface Loc extends Point {
  source: "gps" | "manual" | "chat" | "default";
  accuracyM?: number;
  /** Chat-д бичсэн газрын нэр ("1-р хороолол"). */
  label?: string;
  /** Хэзээ тогтоосон/баталгаажуулсан (ms). */
  at?: number;
}

interface LocationState {
  loc: Loc;
  /** Хайлтад ашиглах цэг: Улаанбаатараас гадуур бол хотын төв (өгөгдөл одоогоор зөвхөн УБ). */
  searchAt: Point;
  outside: boolean;
  busy: boolean;
  error: string | null;
  /** Анхны байршил тодорхойлох оролдлого дууссан эсэх (chat-ын анхны асуултад). */
  ready: boolean;
  /** GPS/browser-ээс байршил авна. Амжилттай бол Loc буцаана. */
  locate: () => Promise<Loc | null>;
  setManual: (lat: number, lng: number) => void;
  /** Chat-д бичсэн газрын нэрээр олсон байршил. */
  setFromChat: (lat: number, lng: number, label: string) => void;
  /** GPS хуучин (5 мин+) бол шинэчилнэ; одоогийн байршлыг буцаана. */
  freshen: () => Promise<Loc>;
  /** Байршлыг солихгүйгээр GPS-ийг уншина (зөвшөөрөл өгсөн үед л). */
  peekGps: () => Promise<Point | null>;
  /** Одоогийн байршлыг "зөв" гэж баталгаажуулсан цагийг шинэчилнэ. */
  touch: () => void;
}

const Ctx = createContext<LocationState | null>(null);
const KEY = "loc"; // localStorage (tab хаагаад нээхэд үлдэнэ, 24 цагаас хуучныг хаяна, logout-д устана); серверт хадгалахгүй, зөвхөн хайлтад
const LOC_TTL_MS = 24 * 60 * 60 * 1000;

/** Хэрэглэгчийн байршлыг бүх хуудсанд нэг газраас удирдана. */
export function LocationProvider({ children }: { children: React.ReactNode }) {
  const [loc, setLoc] = useState<Loc>({ ...UB_CENTER, source: "default" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  const locRef = useRef(loc);
  locRef.current = loc;
  const save = useCallback((l: Loc) => {
    const v = { ...l, at: l.at ?? Date.now() };
    locRef.current = v;
    setLoc(v);
    writeJson(KEY, v);
  }, []);

  const locate = useCallback(
    () =>
      new Promise<Loc | null>((resolve) => {
        if (!navigator.geolocation) {
          setError("Энэ browser байршил тодорхойлж чадахгүй. Зураг дээрээс сонгоно уу.");
          return resolve(null);
        }
        setBusy(true);
        setError(null);
        let done = false;
        // Зөвшөөрлийн асуултад хариулахгүй орхивол browser хэзээ ч хариу өгөхгүй тул өөрсдөө хугацаа тавина.
        const watchdog = setTimeout(() => {
          if (done) return;
          done = true;
          setBusy(false);
          setError('Байршил тодорхойлж чадсангүй. Browser-ийн асуултад "Allow" дарах эсвэл зураг дээрээс сонгоно уу.');
          resolve(null);
        }, 12_000);
        navigator.geolocation.getCurrentPosition(
          (p) => {
            if (done) return;
            done = true;
            clearTimeout(watchdog);
            const l: Loc = {
              lat: p.coords.latitude,
              lng: p.coords.longitude,
              source: "gps",
              accuracyM: Math.round(p.coords.accuracy),
            };
            save(l);
            setBusy(false);
            resolve(l);
          },
          (e) => {
            if (done) return;
            done = true;
            clearTimeout(watchdog);
            setBusy(false);
            setError(
              e.code === e.PERMISSION_DENIED
                ? "Байршлын зөвшөөрөл өгөөгүй байна. Browser-ийн тохиргооноос зөвшөөрөх эсвэл зураг дээрээс сонгоно уу."
                : "Байршил тодорхойлж чадсангүй. Зураг дээрээс сонгоно уу.",
            );
            resolve(null);
          },
          // Хөдөлж буй хэрэглэгч: хуучин (cache) байршил өгөхгүй.
          { enableHighAccuracy: true, timeout: 10_000, maximumAge: 0 },
        );
      }),
    [save],
  );

  const setManual = useCallback(
    (lat: number, lng: number) => {
      setError(null);
      save({ lat, lng, source: "manual" });
    },
    [save],
  );

  const setFromChat = useCallback(
    (lat: number, lng: number, label: string) => {
      setError(null);
      save({ lat, lng, source: "chat", label });
    },
    [save],
  );

  const freshen = useCallback(async (): Promise<Loc> => {
    const l = locRef.current;
    if (l.source === "gps" && Date.now() - (l.at ?? 0) > GPS_FRESH_MS) return (await locate()) ?? locRef.current;
    return l;
  }, [locate]);

  const peekGps = useCallback(
    () =>
      new Promise<Point | null>((resolve) => {
        if (!navigator.geolocation || !navigator.permissions) return resolve(null);
        navigator.permissions
          .query({ name: "geolocation" })
          .then((st) => {
            if (st.state !== "granted") return resolve(null);
            navigator.geolocation.getCurrentPosition(
              (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
              () => resolve(null),
              { enableHighAccuracy: true, timeout: 10_000, maximumAge: 60_000 },
            );
          })
          .catch(() => resolve(null));
      }),
    [],
  );

  const touch = useCallback(() => save({ ...locRef.current, at: Date.now() }), [save]);

  // Tab руу буцаж ороход хуучин GPS-ийг шинэчилнэ (хэрэглэгч хөдөлсөн байж болно).
  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState === "visible") void freshen();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [freshen]);

  useEffect(() => {
    const stored = readJson<Loc>(KEY);
    const saved = stored && Date.now() - (stored.at ?? 0) <= LOC_TTL_MS ? stored : null;
    if (saved) setLoc(saved);
    else if (stored) removeKey(KEY);
    // Гараар сонгосон эсвэл chat-д бичсэн байршлыг хүндэтгэнэ. Бусад үед зөвшөөрөл байвал асуулгүйгээр шинэчилнэ (өөр газар очсон байж болно).
    if (saved?.source === "manual" || saved?.source === "chat") return setReady(true);
    // Анх ороход байршил асууна (хэрэглэгчийн шийдвэр 2026-12-19). Өмнө нь татгалзсан бол browser дахин асуудаггүй тул шууд дуусгана.
    const ask = () => void locate().finally(() => setReady(true));
    if (!navigator.permissions) return ask();
    navigator.permissions
      .query({ name: "geolocation" })
      .then((s) => {
        if (s.state === "denied") {
          setError("Байршлын зөвшөөрөл хаалттай байна. Хаана байгаагаа chat-д бичих эсвэл зураг дээрээс сонгоно уу.");
          setReady(true);
        } else ask();
      })
      .catch(ask);
  }, [locate]);

  const outside = loc.source !== "default" && !inUb(loc);
  const searchAt = outside ? UB_CENTER : { lat: loc.lat, lng: loc.lng };
  return (
    <Ctx.Provider
      value={{ loc, searchAt, outside, busy, error, ready, locate, setManual, setFromChat, freshen, peekGps, touch }}
    >
      {children}
    </Ctx.Provider>
  );
}

export function useLocation(): LocationState {
  const v = useContext(Ctx);
  if (!v) throw new Error("LocationProvider алга");
  return v;
}
