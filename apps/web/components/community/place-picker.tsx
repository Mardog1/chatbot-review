"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { categoryMeta, formatDistance } from "@/lib/categories";
import type { PostPlace } from "@/lib/community";
import { useT } from "@/lib/i18n";
import { useLocation } from "@/lib/location";
import type { Place } from "@/lib/types";

const NEARBY_COUNT = 5;
const TYPING_PAUSE_MS = 200;

/** Газар сонгох: бичээгүй үед ойролцоох газрууд, бичихэд нэрээр (кирилл, латин) хайна. */
export function PlacePicker({ value, onChange }: { value: PostPlace | null; onChange: (p: PostPlace | null) => void }) {
  const { searchAt } = useLocation();
  const t = useT();
  const { lat, lng } = searchAt;
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<Place[] | null>(null);
  const [failed, setFailed] = useState(false);
  const picked = value !== null;

  useEffect(() => {
    if (picked) return;
    let stale = false;
    const q = query.trim();
    const near = `lat=${lat}&lng=${lng}`;
    const timer = setTimeout(
      () => {
        api<{ items: Place[] }>(q ? `/places/search?q=${encodeURIComponent(q)}&${near}` : `/places?${near}`)
          .then((r) => {
            if (stale) return;
            setFailed(false);
            setItems(q ? r.items : r.items.slice(0, NEARBY_COUNT));
          })
          .catch(() => {
            if (stale) return;
            setFailed(true);
            setItems([]);
          });
      },
      q ? TYPING_PAUSE_MS : 0,
    );
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [picked, query, lat, lng]);

  if (value) {
    return (
      <div
        data-testid="picked-place"
        className="flex items-center gap-2 rounded-xl border border-brand/40 bg-teal-50 py-1.5 pl-3.5 pr-1.5 text-sm font-bold"
      >
        <span>{categoryMeta(value.category).emoji}</span>
        <span className="min-w-0 flex-1 truncate">{value.name}</span>
        <button
          type="button"
          onClick={() => {
            setQuery("");
            onChange(null);
          }}
          className="rounded-lg px-3 py-2 text-xs text-zinc-600 hover:text-brand"
        >
          {t.community.changePlace}
        </button>
      </div>
    );
  }
  const q = query.trim();
  return (
    <div>
      <input
        type="search"
        aria-label={t.community.placeName}
        placeholder={t.community.searchPlace}
        value={query}
        maxLength={60}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.preventDefault(); // постыг дутуу илгээхгүй
        }}
        className="w-full rounded-xl border border-zinc-200 bg-zinc-50/60 px-3.5 py-2.5 text-base outline-none focus:border-brand-light focus:ring-4 focus:ring-teal-500/15"
      />
      {!q && items && items.length > 0 && (
        <p className="mt-2 text-xs font-semibold text-zinc-500">{t.community.nearbyPlaces}</p>
      )}
      <ul data-testid="place-options" className="mt-1 max-h-64 overflow-y-auto overscroll-contain">
        {items?.map((p) => {
          const meta = categoryMeta(p.category);
          return (
            <li key={p.id}>
              <button
                type="button"
                onClick={() => onChange({ id: p.id, name: p.name, category: p.category })}
                className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-sm transition hover:bg-zinc-100"
              >
                <span className="text-lg">{meta.emoji}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{p.name}</span>
                  <span className="block truncate text-xs text-zinc-500">
                    {[t.category[p.category], formatDistance(p.distanceM, t), p.address].filter(Boolean).join(" · ")}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {q && items?.length === 0 && (
        <p className="px-2.5 py-2 text-sm text-zinc-500">
          {failed ? t.community.searchFailed : t.community.placeNotFound}
        </p>
      )}
    </div>
  );
}
