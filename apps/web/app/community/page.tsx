"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { Composer } from "@/components/community/composer";
import { PostCard } from "@/components/community/post-card";
import { Shell } from "@/components/shell";
import { Tabs } from "@/components/tabs";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { categoryMeta } from "@/lib/categories";
import type { Post, PostFilter, PostPlace, PostSort } from "@/lib/community";
import { readJson, writeJson } from "@/lib/storage";
import type { Place } from "@/lib/types";

const VIEW_KEY = "community:posts";
const FILTERS: [PostFilter | null, string][] = [
  [null, "Бүгд"],
  ["praise", "👍 Магтаал"],
  ["critique", "👎 Шүүмж"],
  ["talk", "💬 Яриа"],
];

// useSearchParams нь Suspense шаарддаг (Next.js static build).
export default function CommunityPage() {
  return (
    <Shell>
      <Suspense>
        <Community />
      </Suspense>
    </Shell>
  );
}

/** Газрын талаарх нээлттэй ярилцлага. `?place=<id>`: зөвхөн нэг газрынх. */
function Community() {
  const { me, token, loading } = useAuth();
  // Token 12 минут тутам солигддог: жагсаалтыг тэр болгонд биш, зөвхөн хэрэглэгч солигдоход дахин ачаална.
  const tokenRef = useRef(token);
  tokenRef.current = token;
  const viewer = me?.id;
  const placeId = useSearchParams().get("place");
  const [place, setPlace] = useState<PostPlace | null>(null);
  const [sort, setSort] = useState<PostSort>("hot");
  const [filter, setFilter] = useState<PostFilter | null>(null);
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [next, setNext] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  // Пост руу ороод буцахад эрэмбэ, шүүлтүүр хэвээр үлдэнэ.
  const [restored, setRestored] = useState(false);
  useEffect(() => {
    const v = readJson<{ sort?: PostSort; filter?: PostFilter | null }>(VIEW_KEY, "session");
    if (v?.sort === "new") setSort("new");
    if (FILTERS.some(([id]) => id !== null && id === v?.filter)) setFilter(v!.filter!);
    setRestored(true);
  }, []);
  useEffect(() => {
    if (restored) writeJson(VIEW_KEY, { sort, filter }, "session");
  }, [restored, sort, filter]);

  useEffect(() => {
    setPlace(null);
    if (!placeId) return;
    let stale = false;
    api<{ place: Place }>(`/places/${encodeURIComponent(placeId)}`)
      .then(({ place: p }) => !stale && setPlace({ id: p.id, name: p.name, category: p.category }))
      .catch(() => {});
    return () => {
      stale = true;
    };
  }, [placeId]);

  // Шүүлтүүр солих хооронд ирсэн хуучин хариуг үл тооно.
  const request = useRef(0);
  const load = useCallback(
    async (offset: number) => {
      const current = ++request.current;
      const qs = new URLSearchParams({ sort, offset: String(offset) });
      if (filter) qs.set("filter", filter);
      if (placeId) qs.set("place", placeId);
      setFailed(false);
      try {
        const r = await api<{ items: Post[]; next: number | null }>(`/posts?${qs}`, {
          token: viewer ? tokenRef.current : null,
        });
        if (current !== request.current) return;
        // Шинэ пост нэмэгдвэл хуудаслалт шилждэг тул давхардлыг хасна.
        setPosts((old) => {
          const kept = offset > 0 && old ? old : [];
          return [...kept, ...r.items.filter((p) => !kept.some((k) => k.id === p.id))];
        });
        setNext(r.next);
      } catch {
        if (current === request.current) setFailed(true);
      }
    },
    [sort, filter, placeId, viewer],
  );
  useEffect(() => {
    if (loading || !restored) return;
    setPosts(null);
    void load(0);
  }, [loading, restored, load]);

  return (
    <>
      <section className="py-5">
        <h1 className="text-2xl font-medium tracking-tight">Community</h1>
        <p className="mt-1 text-sm text-zinc-500">
          Очсон газраа магтаж, шүүмжилж, асууж ярилцаарай. Юу нь болж, юу нь болохгүй байгааг бусдад хэлье.
        </p>
      </section>
      {place && (
        <div
          data-testid="community-place"
          className="mb-3 flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm"
        >
          <span>{categoryMeta(place.category).emoji}</span>
          <Link
            href={`/places/${place.id}?from=community`}
            className="min-w-0 flex-1 truncate font-bold hover:text-brand"
          >
            {place.name}
          </Link>
          <Link href="/community" className="shrink-0 font-bold text-brand">
            Бүх газар
          </Link>
        </div>
      )}
      <Composer place={place} onPosted={(p) => setPosts((old) => [p, ...(old ?? [])])} />

      <div className="mt-5">
        <Tabs
          items={[
            ["hot", "Идэвхтэй"],
            ["new", "Шинэ"],
          ]}
          value={sort}
          onChange={setSort}
        />
      </div>
      <fieldset className="mt-3 flex flex-wrap gap-1" aria-label="Шүүх">
        {FILTERS.map(([id, label]) => (
          <button
            key={label}
            type="button"
            aria-pressed={filter === id}
            onClick={() => setFilter(id)}
            className={`rounded-full px-2.5 py-2 text-xs sm:px-3.5 font-bold transition ${
              filter === id ? "bg-teal-50 text-brand ring-1 ring-brand/40" : "bg-white text-zinc-600 hover:text-ink"
            }`}
          >
            {label}
          </button>
        ))}
      </fieldset>

      <section className="mt-4 space-y-3">
        {posts === null &&
          !failed &&
          [0, 1, 2].map((i) => <div key={i} className="card h-32 animate-pulse bg-white/60" />)}
        {posts?.length === 0 && (
          <p className="card px-6 py-10 text-center text-sm text-zinc-500">
            {filter || placeId ? "Энд одоохондоо пост алга." : "Одоохондоо пост алга."} Эхний яриаг та эхлүүлээрэй!
          </p>
        )}
        {posts?.map((p) => (
          <PostCard
            key={p.id}
            post={p}
            onDeleted={() => setPosts((old) => old?.filter((x) => x.id !== p.id) ?? null)}
          />
        ))}
        {failed && (
          <div className="card p-6 text-center text-sm text-zinc-500">
            <p>Ачаалж чадсангүй.</p>
            <button type="button" onClick={() => load(posts?.length ?? 0)} className="mt-2 font-bold text-brand">
              Дахин оролдох
            </button>
          </div>
        )}
        {next !== null && !failed && posts && (
          <button
            type="button"
            onClick={() => load(next)}
            className="w-full rounded-2xl py-3 text-sm font-bold text-brand hover:bg-white"
          >
            Цааш үзэх
          </button>
        )}
      </section>
    </>
  );
}
