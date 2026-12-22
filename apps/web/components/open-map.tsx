"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useRef } from "react";
import { categoryMeta } from "@/lib/categories";
import { useT } from "@/lib/i18n";
import type { MapPlace } from "./place-map";

// Нээлттэй газрын зураг: MapLibre GL + OpenFreeMap (OpenStreetMap өгөгдөл). Key, төлбөр шаардлагагүй.
export const OPEN_STYLE = "https://tiles.openfreemap.org/styles/liberty";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function OpenMap({
  places,
  me,
  height,
  zoom,
  onPick,
  linkSuffix = "",
}: {
  places: MapPlace[];
  me?: { lat: number; lng: number } | null;
  height: number;
  zoom: number;
  /** Өгвөл зураг дээр дарж/чирж байршил сонгоно. */
  onPick?: (lat: number, lng: number) => void;
  linkSuffix?: string;
}) {
  const t = useT();
  const ref = useRef<HTMLDivElement>(null);
  const pinRef = useRef<import("maplibre-gl").Marker | null>(null);
  const mapRef = useRef<import("maplibre-gl").Map | null>(null);
  const key = places.map((p) => p.id).join(",") + (me ? `|${me.lat},${me.lng}` : "");

  // biome-ignore lint/correctness/useExhaustiveDependencies: зургийг зөвхөн газрууд/байршил (key) өөрчлөгдөхөд дахин үүсгэнэ; places массив render бүрт шинэ байдаг
  useEffect(() => {
    if (!ref.current) return;
    let map: import("maplibre-gl").Map | null = null;
    let cancelled = false;
    (async () => {
      const maplibregl = await import("maplibre-gl");
      if (cancelled || !ref.current) return;
      maplibregl.setWorkerUrl("/maplibre/maplibre-gl-worker.mjs");
      const first = places[0] ?? me ?? { lat: 47.9186, lng: 106.9177 };
      map = new maplibregl.Map({
        container: ref.current,
        style: OPEN_STYLE,
        center: [first.lng, first.lat],
        zoom,
        attributionControl: { compact: true },
        cooperativeGestures: !onPick,
      });
      mapRef.current = map;
      map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");

      const pts = [
        ...places.map((p) => [p.lng, p.lat] as [number, number]),
        ...(me ? [[me.lng, me.lat] as [number, number]] : []),
      ];
      if (pts.length > 1) {
        const b = new maplibregl.LngLatBounds(pts[0], pts[0]);
        for (const p of pts) b.extend(p);
        map.fitBounds(b, { padding: 48, maxZoom: 16, animate: false });
      }

      if (me && onPick) {
        const pin = new maplibregl.Marker({ color: "#0f766e", draggable: true }).setLngLat([me.lng, me.lat]).addTo(map);
        pinRef.current = pin;
        pin.getElement().dataset.testid = "pick-marker";
        pin.on("dragend", () => {
          const p = pin.getLngLat();
          onPick(p.lat, p.lng);
        });
        map.on("click", (e) => {
          pin.setLngLat(e.lngLat);
          onPick(e.lngLat.lat, e.lngLat.lng);
        });
      } else if (me) {
        const el = document.createElement("div");
        el.className =
          "size-4 rounded-full border-[3px] border-white bg-sky-500 shadow-[0_0_0_6px_rgba(14,165,233,0.25)]";
        el.title = t.place.yourLocation;
        new maplibregl.Marker({ element: el }).setLngLat([me.lng, me.lat]).addTo(map);
      }
      for (const p of places) {
        const el = document.createElement("button");
        el.type = "button";
        el.dataset.testid = "map-marker";
        el.setAttribute("aria-label", p.name);
        el.className =
          "grid size-10 place-items-center rounded-2xl border-2 border-white bg-white text-xl shadow-lg shadow-teal-900/20 cursor-pointer";
        el.textContent = categoryMeta(p.category).emoji;
        const popup = new maplibregl.Popup({ offset: 24, closeButton: false }).setHTML(
          `<a href="/places/${esc(p.id)}${esc(linkSuffix)}" class="map-pop-name">${esc(p.name)}</a>` +
            `<a href="https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}" target="_blank" rel="noreferrer" class="map-pop-link">${esc(t.place.directionsGoogle)}</a>`,
        );
        new maplibregl.Marker({ element: el, anchor: "bottom" }).setLngLat([p.lng, p.lat]).setPopup(popup).addTo(map);
      }
    })();
    return () => {
      cancelled = true;
      map?.remove();
    };
  }, [onPick ? "pick" : key, zoom]);

  // Сонгох горимд гаднаас байршил солигдвол (жишээ нь "Хотын төв") тэмдгийг шилжүүлнэ.
  // biome-ignore lint/correctness/useExhaustiveDependencies: me объект render бүрт шинэ тул координатаар нь харьцуулна
  useEffect(() => {
    if (!onPick || !me || !pinRef.current) return;
    const cur = pinRef.current.getLngLat();
    if (Math.abs(cur.lat - me.lat) < 1e-7 && Math.abs(cur.lng - me.lng) < 1e-7) return;
    pinRef.current.setLngLat([me.lng, me.lat]);
    mapRef.current?.easeTo({ center: [me.lng, me.lat] });
  }, [onPick, me?.lat, me?.lng]);

  return <div ref={ref} style={{ height }} className="w-full" />;
}
