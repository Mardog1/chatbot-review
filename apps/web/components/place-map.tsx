"use client";

import { AdvancedMarker, APIProvider, Map as GoogleMap, InfoWindow } from "@vis.gl/react-google-maps";
import Link from "next/link";
import { useState } from "react";
import { categoryMeta } from "@/lib/categories";
import { usePublicConfig } from "@/lib/config";
import { MapLinks } from "./map-links";
import { OpenMap } from "./open-map";

export interface MapPlace {
  id: string;
  name: string;
  category: string;
  lat: number;
  lng: number;
}

interface Props {
  places: MapPlace[];
  me?: { lat: number; lng: number } | null;
  height?: number;
  zoom?: number;
  /** "chat" бол газрын хуудаснаас chat руу буцна. */
  from?: "chat";
}

/**
 * Газрын зураг. Анхдагч нь нээлттэй зураг (MapLibre + OpenFreeMap, key/төлбөргүй).
 * MAP_PROVIDER=google ба key байвал Google Maps (billing шаардлагатай). Газрын өгөгдөл OSM-ээс (ODbL).
 */
export function PlaceMap({ places, me, height = 260, zoom = 15, from }: Props) {
  const suffix = from ? `?from=${from}` : "";
  const cfg = usePublicConfig();
  const [open, setOpen] = useState<string | null>(null);
  const first = places[0];

  if (!cfg) return <div className="card animate-pulse bg-white/60" style={{ height }} />;
  if (cfg.mapProvider === "osm") {
    return (
      <div data-testid="place-map" data-provider="osm" className="card overflow-hidden p-0">
        <OpenMap places={places} me={me} height={height} zoom={zoom} linkSuffix={suffix} />
      </div>
    );
  }
  if (!cfg.mapsKey) {
    return (
      <div
        data-testid="map-fallback"
        className="card flex flex-col items-center justify-center gap-3 bg-gradient-to-br from-teal-50 to-white p-6 text-center"
        style={{ minHeight: Math.min(height, 180) }}
      >
        <span className="text-3xl">🗺️</span>
        <p className="text-sm text-zinc-500">Газрын зураг идэвхжээгүй байна (Google Maps түлхүүр тохируулаагүй).</p>
        {first && places.length === 1 && <MapLinks lat={first.lat} lng={first.lng} />}
      </div>
    );
  }

  const bounds =
    places.length > 1 || (me && first)
      ? {
          north: Math.max(...places.map((p) => p.lat), me?.lat ?? -90),
          south: Math.min(...places.map((p) => p.lat), me?.lat ?? 90),
          east: Math.max(...places.map((p) => p.lng), me?.lng ?? -180),
          west: Math.min(...places.map((p) => p.lng), me?.lng ?? 180),
          padding: 48,
        }
      : undefined;

  return (
    <div data-testid="place-map" data-provider="google" className="card overflow-hidden p-0">
      <APIProvider apiKey={cfg.mapsKey} language="mn" region="MN">
        <div style={{ height }}>
          <GoogleMap
            mapId={cfg.mapsMapId}
            defaultCenter={first ? { lat: first.lat, lng: first.lng } : (me ?? { lat: 47.9186, lng: 106.9177 })}
            defaultZoom={zoom}
            defaultBounds={bounds}
            gestureHandling="cooperative"
            disableDefaultUI
            zoomControl
            clickableIcons={false}
          >
            {me && (
              <AdvancedMarker position={me} title="Таны байршил">
                <span className="block size-4 rounded-full border-[3px] border-white bg-sky-500 shadow-[0_0_0_6px_rgba(14,165,233,0.25)]" />
              </AdvancedMarker>
            )}
            {places.map((p) => (
              <AdvancedMarker
                key={p.id}
                position={{ lat: p.lat, lng: p.lng }}
                title={p.name}
                onClick={() => setOpen(p.id)}
              >
                <span className="grid size-10 place-items-center rounded-2xl border-2 border-white bg-white text-xl shadow-lg shadow-teal-900/20">
                  {categoryMeta(p.category).emoji}
                </span>
              </AdvancedMarker>
            ))}
            {open &&
              (() => {
                const p = places.find((x) => x.id === open);
                if (!p) return null;
                return (
                  <InfoWindow
                    position={{ lat: p.lat, lng: p.lng }}
                    pixelOffset={[0, -44]}
                    onCloseClick={() => setOpen(null)}
                    headerDisabled
                  >
                    <div className="max-w-[200px] p-1">
                      <Link href={`/places/${p.id}${suffix}`} className="font-bold text-ink hover:text-brand">
                        {p.name}
                      </Link>
                      <a
                        href={`https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}`}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-1 block text-xs font-bold text-brand"
                      >
                        Чиглэл →
                      </a>
                    </div>
                  </InfoWindow>
                );
              })()}
          </GoogleMap>
        </div>
      </APIProvider>
      <p className="px-3 py-1.5 text-[10px] text-zinc-400">
        Газрын мэдээлэл © OpenStreetMap contributors (ODbL), © Overture Maps Foundation
      </p>
    </div>
  );
}
