"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";

export const UB_CENTER = { lat: 47.9186, lng: 106.9177 };

export interface Loc {
  lat: number;
  lng: number;
  source: "gps" | "manual" | "default";
  accuracyM?: number;
}

interface LocationState {
  loc: Loc;
  busy: boolean;
  error: string | null;
  /** GPS/browser-ээс байршил авна. Амжилттай бол Loc буцаана. */
  locate: () => Promise<Loc | null>;
  setManual: (lat: number, lng: number) => void;
}

const Ctx = createContext<LocationState | null>(null);
const KEY = "loc"; // sessionStorage: tab хаахад арилна, серверт илгээгдэхгүй (зөвхөн хайлтад)

/** Хэрэглэгчийн байршлыг бүх хуудсанд нэг газраас удирдана. */
export function LocationProvider({ children }: { children: React.ReactNode }) {
  const [loc, setLoc] = useState<Loc>({ ...UB_CENTER, source: "default" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = (l: Loc) => {
    setLoc(l);
    try {
      sessionStorage.setItem(KEY, JSON.stringify(l));
    } catch {}
  };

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
          setError("Байршил тодорхойлж чадсангүй. Browser-ийн асуултад \"Allow\" дарах эсвэл зураг дээрээс сонгоно уу.");
          resolve(null);
        }, 12_000);
        navigator.geolocation.getCurrentPosition(
          (p) => {
            if (done) return;
            done = true;
            clearTimeout(watchdog);
            const l: Loc = { lat: p.coords.latitude, lng: p.coords.longitude, source: "gps", accuracyM: Math.round(p.coords.accuracy) };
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
          { enableHighAccuracy: true, timeout: 10_000, maximumAge: 60_000 },
        );
      }),
    [],
  );

  const setManual = useCallback((lat: number, lng: number) => {
    setError(null);
    save({ lat, lng, source: "manual" });
  }, []);

  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(KEY);
      if (saved) return setLoc(JSON.parse(saved) as Loc);
    } catch {}
    // Зөвшөөрөл өмнө нь өгсөн бол асуулгүйгээр авна.
    navigator.permissions
      ?.query({ name: "geolocation" })
      .then((s) => {
        if (s.state === "granted") void locate();
      })
      .catch(() => {});
  }, [locate]);

  return <Ctx.Provider value={{ loc, busy, error, locate, setManual }}>{children}</Ctx.Provider>;
}

export function useLocation(): LocationState {
  const v = useContext(Ctx);
  if (!v) throw new Error("LocationProvider алга");
  return v;
}
