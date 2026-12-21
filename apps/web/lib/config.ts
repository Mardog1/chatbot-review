"use client";

import { useEffect, useState } from "react";
import { api } from "./api";

export interface PublicConfig {
  mapProvider: "osm" | "google";
  mapsKey: string | null;
  mapsMapId: string;
}

let cached: Promise<PublicConfig> | null = null;

/** API-ийн нээлттэй тохиргоо (Google Maps key гэх мэт). Нэг удаа татаад санах ойд хадгална. */
export function usePublicConfig(): PublicConfig | null {
  const [cfg, setCfg] = useState<PublicConfig | null>(null);
  useEffect(() => {
    cached ??= api<PublicConfig>("/config/public").catch(() => ({
      mapProvider: "osm" as const,
      mapsKey: null,
      mapsMapId: "DEMO_MAP_ID",
    }));
    cached.then(setCfg);
  }, []);
  return cfg;
}

export const mapsSearchUrl = (lat: number, lng: number) =>
  `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
export const mapsDirectionsUrl = (lat: number, lng: number) =>
  `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
