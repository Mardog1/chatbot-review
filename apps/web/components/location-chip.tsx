"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { UB_CENTER, useLocation } from "@/lib/location";
import { PinIcon } from "./icons";

const OpenMap = dynamic(() => import("./open-map").then((m) => m.OpenMap), { ssr: false });

export const OPEN_PICKER = "open-location-picker";

/** Одоогийн байршлыг харуулж, GPS-ээр эсвэл зураг дээрээс солих товч. */
export function LocationChip() {
  const { loc, busy, error, locate, outside } = useLocation();
  const [picking, setPicking] = useState(false);
  // Chat-ын "байршлаа заах" товч энэ цонхыг нээнэ.
  useEffect(() => {
    const open = () => setPicking(true);
    window.addEventListener(OPEN_PICKER, open);
    return () => window.removeEventListener(OPEN_PICKER, open);
  }, []);

  const label =
    loc.source === "gps"
      ? `Таны байршил${loc.accuracyM ? ` (±${loc.accuracyM >= 1000 ? `${(loc.accuracyM / 1000).toFixed(1)} км` : `${loc.accuracyM} м`})` : ""}`
      : loc.source === "manual"
        ? "Зураг дээр сонгосон байршил"
        : loc.source === "chat"
          ? `${loc.label ?? "Бичсэн газар"} орчим`
          : "Хотын төвөөс тооцож байна";
  const inaccurate = loc.source === "gps" && (loc.accuracyM ?? 0) > 1500;

  return (
    <div className="flex flex-col items-center gap-2" data-testid="location-chip" data-source={loc.source}>
      <div className="flex flex-wrap items-center justify-center gap-1.5">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold shadow-sm ${loc.source === "default" ? "bg-amber-50 text-amber-800" : "bg-white/90 text-brand"}`}
        >
          <PinIcon width={14} height={14} /> {label}
        </span>
        <button
          onClick={() => locate()}
          disabled={busy}
          className="rounded-full bg-brand-gradient px-3 py-1.5 text-xs font-bold text-white shadow-sm disabled:opacity-60"
        >
          {busy ? "Тодорхойлж байна…" : "📍 Миний ойролцоо"}
        </button>
        <button
          onClick={() => setPicking(true)}
          className="rounded-full bg-white/90 px-3 py-1.5 text-xs font-bold text-zinc-600 shadow-sm hover:text-brand"
        >
          🗺️ Зураг дээр сонгох
        </button>
      </div>
      {outside && !error && (
        <p role="alert" className="max-w-sm rounded-2xl bg-amber-50 px-3 py-2 text-center text-xs text-amber-800">
          Та Улаанбаатараас гадна байгаа бололтой. Одоогоор зөвхөн Улаанбаатарын газрууд байгаа тул хотын төвөөс харуулж
          байна.
        </p>
      )}
      {(error || inaccurate) && (
        <p role="alert" className="max-w-sm rounded-2xl bg-amber-50 px-3 py-2 text-center text-xs text-amber-800">
          {error ??
            "Байршил ойролцоо байна (компьютер дээр ихэвчлэн ингэдэг). Илүү нарийн болгох бол зураг дээрээс сонгоно уу."}
        </p>
      )}
      {picking && <PickerSheet onClose={() => setPicking(false)} />}
    </div>
  );
}

function PickerSheet({ onClose }: { onClose: () => void }) {
  const { loc, setManual } = useLocation();
  const [point, setPoint] = useState({ lat: loc.lat, lng: loc.lng });
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 backdrop-blur-sm sm:items-center"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-label="Байршил сонгох"
        onClick={(e) => e.stopPropagation()}
        className="animate-fade-up w-full max-w-md overflow-hidden rounded-t-[2rem] bg-white shadow-2xl sm:rounded-[2rem]"
      >
        <div className="p-5 pb-3">
          <h2 className="text-lg font-semibold">Байршлаа сонгох</h2>
          <p className="text-sm text-zinc-500">Зураг дээр дарж эсвэл ногоон тэмдгийг чирж байрлалаа заана уу.</p>
        </div>
        <OpenMap places={[]} me={point} height={340} zoom={14} onPick={(lat, lng) => setPoint({ lat, lng })} />
        <div className="flex gap-2 p-5">
          <button
            onClick={() => setPoint(UB_CENTER)}
            className="rounded-2xl px-4 py-3 text-sm font-bold text-zinc-600 hover:bg-zinc-100"
          >
            Хотын төв
          </button>
          <button
            onClick={() => {
              setManual(point.lat, point.lng);
              onClose();
            }}
            className="flex-1 rounded-xl bg-ink px-4 py-3 font-semibold text-white transition hover:bg-brand"
          >
            Энэ байршлыг ашиглах
          </button>
        </div>
      </div>
    </div>
  );
}
