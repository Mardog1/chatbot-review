"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { useT } from "@/lib/i18n";
import { UB_CENTER, useLocation } from "@/lib/location";
import { PinIcon } from "./icons";
import { Overlay } from "./overlay";

const OpenMap = dynamic(() => import("./open-map").then((m) => m.OpenMap), { ssr: false });

export const OPEN_PICKER = "open-location-picker";

/** Одоогийн байршлыг харуулж, GPS-ээр эсвэл зураг дээрээс солих товч. */
export function LocationChip() {
  const { loc, busy, error, locate, outside } = useLocation();
  const t = useT();
  const [picking, setPicking] = useState(false);
  // Chat-ын "байршлаа заах" товч энэ цонхыг нээнэ.
  useEffect(() => {
    const open = () => setPicking(true);
    window.addEventListener(OPEN_PICKER, open);
    return () => window.removeEventListener(OPEN_PICKER, open);
  }, []);

  const meters = loc.accuracyM;
  const accuracy = !meters ? null : meters >= 1000 ? t.format.km((meters / 1000).toFixed(1)) : t.format.meters(meters);
  const label =
    loc.source === "gps"
      ? t.location.yours(accuracy)
      : loc.source === "manual"
        ? t.location.picked
        : loc.source === "chat"
          ? t.location.around(loc.label ?? t.location.typedPlace)
          : t.location.center;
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
          type="button"
          onClick={() => locate()}
          disabled={busy}
          className="rounded-full bg-brand-gradient px-3 py-1.5 text-xs font-bold text-white shadow-sm disabled:opacity-60"
        >
          {busy ? t.location.locating : t.location.nearMe}
        </button>
        <button
          type="button"
          onClick={() => setPicking(true)}
          className="rounded-full bg-white/90 px-3 py-1.5 text-xs font-bold text-zinc-600 shadow-sm hover:text-brand"
        >
          {t.location.pick}
        </button>
      </div>
      {outside && !error && (
        <p role="alert" className="max-w-sm rounded-2xl bg-amber-50 px-3 py-2 text-center text-xs text-amber-800">
          {t.location.outside}
        </p>
      )}
      {(error || inaccurate) && (
        <p role="alert" className="max-w-sm rounded-2xl bg-amber-50 px-3 py-2 text-center text-xs text-amber-800">
          {error ? t.location.errors[error] : t.location.inaccurate}
        </p>
      )}
      {picking && <PickerSheet onClose={() => setPicking(false)} />}
    </div>
  );
}

function PickerSheet({ onClose }: { onClose: () => void }) {
  const { loc, setManual } = useLocation();
  const t = useT();
  const [point, setPoint] = useState({ lat: loc.lat, lng: loc.lng });
  return (
    <Overlay onClose={onClose}>
      <div
        role="dialog"
        aria-label={t.location.pickDialog}
        className="animate-fade-up relative w-full max-w-md overflow-hidden rounded-t-[2rem] bg-white shadow-2xl sm:rounded-[2rem]"
      >
        <div className="p-5 pb-3">
          <h2 className="text-lg font-semibold">{t.location.pickTitle}</h2>
          <p className="text-sm text-zinc-500">{t.location.pickHint}</p>
        </div>
        <OpenMap places={[]} me={point} height={340} zoom={14} onPick={(lat, lng) => setPoint({ lat, lng })} />
        <div className="flex gap-2 p-5">
          <button
            type="button"
            onClick={() => setPoint(UB_CENTER)}
            className="rounded-2xl px-4 py-3 text-sm font-bold text-zinc-600 hover:bg-zinc-100"
          >
            {t.location.cityCenter}
          </button>
          <button
            type="button"
            onClick={() => {
              setManual(point.lat, point.lng);
              onClose();
            }}
            className="flex-1 rounded-xl bg-ink px-4 py-3 font-semibold text-white transition hover:bg-brand"
          >
            {t.location.useThis}
          </button>
        </div>
      </div>
    </Overlay>
  );
}
