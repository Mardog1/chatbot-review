"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { StarBot } from "@/components/brand";
import { ChatIcon } from "@/components/icons";
import { LocationChip } from "@/components/location-chip";
import { PlaceCard } from "@/components/place-card";
import { PlaceMap } from "@/components/place-map";
import { ReviewItem } from "@/components/review-item";
import { Shell } from "@/components/shell";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { accentStyle, CATEGORIES, type Category, PRIMARY_CATEGORIES, visibleTiles } from "@/lib/categories";
import { useLocation } from "@/lib/location";
import type { Place, Review } from "@/lib/types";

type Tab = "feed" | "places";
const VIEW_KEY = "community:view";
type SavedView = { tab: Tab; category: Category | null; showAll: boolean; view: "list" | "map"; y: number };

// Community: нэвтрэхгүйгээр үзэж болно. Upvote, review бичихэд нэвтэрнэ.
export default function Community() {
  const { me, token, loading } = useAuth();
  const [tab, setTab] = useState<Tab>("feed");
  const [category, setCategory] = useState<Category | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [feed, setFeed] = useState<Review[] | null>(null);
  const [places, setPlaces] = useState<Place[] | null>(null);
  const [next, setNext] = useState<string | null>(null);
  const [view, setView] = useState<"list" | "map">("list");
  const { loc, searchAt } = useLocation();
  const here = loc.source === "default" ? null : loc;
  // Газар руу ороод буцахад сонгосон tab, ангилал, жагсаалт/зураг, гүйлгэсэн байрлал хэвээр үлдэнэ (энэ tab-ын sessionStorage).
  const [restored, setRestored] = useState(false);
  const scrollTo = useRef<number | null>(null);
  useEffect(() => {
    try {
      const v = JSON.parse(sessionStorage.getItem(VIEW_KEY) ?? "null") as SavedView | null;
      if (v) {
        if (v.tab === "feed" || v.tab === "places") setTab(v.tab);
        if (v.category && CATEGORIES.some((c) => c.id === v.category)) setCategory(v.category);
        setShowAll(!!v.showAll);
        if (v.view === "list" || v.view === "map") setView(v.view);
        if (typeof v.y === "number" && v.y > 0) scrollTo.current = v.y;
      }
    } catch {}
    setRestored(true);
  }, []);
  useEffect(() => {
    if (!restored) return;
    const save = () => {
      try {
        sessionStorage.setItem(
          VIEW_KEY,
          JSON.stringify({ tab, category, showAll, view, y: window.scrollY } satisfies SavedView),
        );
      } catch {}
    };
    save();
    let t: ReturnType<typeof setTimeout> | undefined;
    const onScroll = () => {
      clearTimeout(t);
      t = setTimeout(save, 150);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("pagehide", save);
    return () => {
      clearTimeout(t);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pagehide", save);
    };
  }, [restored, tab, category, showAll, view]);
  // Жагсаалт ачаалагдсаны дараа өмнөх байрлал руу гүйлгэнэ (нэг удаа).
  useEffect(() => {
    if (scrollTo.current == null) return;
    const ready = tab === "places" ? places !== null : feed !== null;
    if (!ready) return;
    const y = scrollTo.current;
    scrollTo.current = null;
    requestAnimationFrame(() => window.scrollTo({ top: y }));
  }, [tab, places, feed]);

  const loadFeed = useCallback(
    async (before?: string) => {
      const r = await api<{ items: Review[]; next: string | null }>(
        `/community/feed${before ? `?before=${before}` : ""}`,
        { token },
      );
      setFeed((f) => (before && f ? [...f, ...r.items] : r.items));
      setNext(r.next);
    },
    [token],
  );

  useEffect(() => {
    if (loading) return;
    loadFeed().catch(() => setFeed([]));
  }, [loading, loadFeed]);

  useEffect(() => {
    if (!restored || tab !== "places") return;
    setPlaces(null);
    // Үргэлж зайгаар эрэмбэлнэ: байршил мэдэгдэхгүй бол хотын төвөөс (дээр нь тодорхой бичнэ).
    const qs = new URLSearchParams({ lat: String(searchAt.lat), lng: String(searchAt.lng) });
    if (category) qs.set("category", category);
    api<{ items: Place[] }>(`/places?${qs}`)
      .then((r) => setPlaces(r.items))
      .catch(() => setPlaces([]));
  }, [restored, tab, category, searchAt.lat, searchAt.lng]);

  return (
    <Shell>
      <section className="mt-4 flex items-center gap-4 py-4">
        <StarBot className="star-glow size-12 shrink-0" />
        <div className="min-w-0 flex-1">
          {me ? (
            <h1 className="text-2xl font-medium tracking-tight" data-testid="greeting">
              Сайн уу, {me.displayName}!
            </h1>
          ) : (
            <h1 className="text-2xl font-medium tracking-tight">Ойрхон газрыг нэг асуултаар</h1>
          )}
          <p className="mt-1 text-sm text-zinc-500">
            Хоол, кофе, зугаа цэнгэл, гоо сайхан. Бусдын бодит review-д тулгуурлан санал болгоно.
          </p>
        </div>
      </section>
      <div className="flex flex-wrap gap-2">
        <Link
          href="/chat"
          className="inline-flex items-center gap-2 rounded-xl bg-ink px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-brand"
        >
          <ChatIcon width={16} height={16} /> Chat-аар асуух
        </Link>
        {!loading && !me && (
          <Link
            href="/register"
            className="rounded-xl bg-[#5eead4] px-4 py-2.5 text-sm font-semibold text-[#053b35] transition hover:brightness-105"
          >
            Бүртгүүлэх
          </Link>
        )}
      </div>

      <section data-testid="category-tiles" className="mt-4 grid grid-cols-4 gap-2 sm:grid-cols-8">
        {visibleTiles(showAll, category).map((c) => {
          const active = category === c.id;
          return (
            <button
              key={c.id}
              onClick={() => {
                setCategory(active ? null : c.id);
                setTab("places");
              }}
              aria-pressed={active}
              style={accentStyle(c)}
              className={`cat-tint cat-tile relative flex flex-col items-center justify-center gap-1 rounded-2xl border-2 bg-gradient-to-br px-0.5 py-3 text-xs font-bold transition ${c.tint} ${
                active ? "border-brand shadow-md shadow-teal-700/20" : "border-transparent hover:-translate-y-0.5"
              }`}
            >
              {active && (
                <span className="absolute -right-1 -top-1 grid size-5 place-items-center rounded-full bg-brand text-[10px] text-white">
                  ✓
                </span>
              )}
              <span className="text-2xl">{c.emoji}</span>
              <span className="line-clamp-2 max-w-full text-center leading-tight sm:text-[11px] sm:tracking-tight">
                {c.label}
              </span>
            </button>
          );
        })}
        <button
          type="button"
          data-testid="more-categories"
          aria-expanded={showAll}
          onClick={() => setShowAll((v) => !v)}
          className="flex flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-zinc-200 bg-white px-1 py-3 text-xs font-bold leading-tight text-zinc-600 transition hover:text-brand"
        >
          <span className="text-2xl">{showAll ? "⌃" : "⋯"}</span>
          <span className="text-center sm:text-[11px] sm:tracking-tight">
            {showAll ? "Хураах" : `Бусад +${CATEGORIES.length - PRIMARY_CATEGORIES.length}`}
          </span>
        </button>
      </section>

      <div className="mt-6 flex gap-1 rounded-2xl bg-white/70 p-1 shadow-sm" role="tablist">
        {(
          [
            ["feed", "Шинэ review"],
            ["places", "Газрууд"],
          ] as [Tab, string][]
        ).map(([id, label]) => (
          <button
            key={id}
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={`flex-1 rounded-xl py-2.5 text-sm font-bold transition ${tab === id ? "bg-ink text-white shadow" : "text-zinc-500 hover:text-ink"}`}
          >
            {label}
          </button>
        ))}
      </div>

      <section className="mt-4 space-y-3">
        {tab === "feed" && (
          <>
            {feed === null && <Skeleton />}
            {feed?.length === 0 && <Empty text="Одоогоор review алга. Анхны review-г та үлдээгээрэй!" />}
            {feed?.map((r) => (
              <ReviewItem key={r.id} review={r} />
            ))}
            {next && (
              <button
                onClick={() => loadFeed(next)}
                className="w-full rounded-2xl py-3 text-sm font-bold text-brand hover:bg-white"
              >
                Цааш үзэх
              </button>
            )}
          </>
        )}
        {tab === "places" && (
          <>
            <LocationChip />
            <div className="flex justify-end gap-1">
              {(
                [
                  ["list", "Жагсаалт"],
                  ["map", "🗺️ Зураг"],
                ] as ["list" | "map", string][]
              ).map(([id, label]) => (
                <button
                  key={id}
                  onClick={() => setView(id)}
                  aria-pressed={view === id}
                  className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${view === id ? "bg-teal-50 text-brand" : "text-zinc-500 hover:text-ink"}`}
                >
                  {label}
                </button>
              ))}
            </div>
            {places === null && <Skeleton />}
            {places?.length === 0 && <Empty text="Энэ ангилалд газар алга байна. Газрын мэдээлэл нэмэгдэж байна." />}
            {view === "map" && places && places.length > 0 && <PlaceMap places={places} me={here} height={380} />}
            {places?.map((p) => (
              <PlaceCard key={p.id} place={p} />
            ))}
          </>
        )}
      </section>

      <p className="mt-10 text-center text-xs text-zinc-400">
        Газрын мэдээлэл: ©{" "}
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" className="underline">
          OpenStreetMap contributors
        </a>{" "}
        (ODbL),{" "}
        <a href="https://docs.overturemaps.org/attribution/" target="_blank" rel="noreferrer" className="underline">
          Overture Maps Foundation
        </a>
      </p>
    </Shell>
  );
}

function Skeleton() {
  return (
    <>
      {[0, 1, 2].map((i) => (
        <div key={i} className="card h-24 animate-pulse bg-white/60" />
      ))}
    </>
  );
}

function Empty({ text }: { text: string }) {
  return (
    <div className="card flex flex-col items-center gap-2 px-6 py-10 text-center">
      <span className="text-4xl">🌱</span>
      <p className="text-sm text-zinc-500">{text}</p>
    </div>
  );
}
