"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { PlaceCard } from "@/components/place-card";
import { ReviewItem } from "@/components/review-item";
import { Shell } from "@/components/shell";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { Place, Review } from "@/lib/types";

type Tab = "reviews" | "saved";

export default function MePage() {
  const { me, token, loading, logout } = useAuth();
  const router = useRouter();
  const leaving = useRef(false);
  // Миний үлдээсэн review-ууд, хадгалсан газрууд (эзэмшигчийн хүсэлт 2026-12-20). Зөвхөн өөрт харагдана.
  const [tab, setTab] = useState<Tab>("reviews");
  const [reviews, setReviews] = useState<Review[] | null>(null);
  const [saved, setSaved] = useState<Place[] | null>(null);
  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get("tab");
    if (t === "saved" || t === "reviews") setTab(t);
  }, []);
  useEffect(() => {
    if (!me || !token) return;
    api<{ items: Review[] }>("/me/reviews", { token }).then((r) => setReviews(r.items)).catch(() => setReviews([]));
    api<{ items: Place[] }>("/me/saved-places", { token }).then((r) => setSaved(r.items)).catch(() => setSaved([]));
  }, [me, token]);
  const pick = (t: Tab) => {
    setTab(t);
    window.history.replaceState(null, "", `/me?tab=${t}`);
  };

  useEffect(() => {
    // Гарах үед нэвтрэх хуудас руу биш, нүүр рүү буцна.
    if (!loading && !me && !leaving.current) router.replace("/login?next=/me");
  }, [loading, me, router]);

  return (
    <Shell>
      {me && (
        <div className="mt-6 space-y-4">
          <div className="card flex items-center gap-4 p-5">
            <span className="grid size-16 place-items-center rounded-3xl bg-brand-gradient text-2xl font-extrabold text-white">
              {me.displayName.slice(0, 1).toUpperCase()}
            </span>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-zinc-400">Профайл</p>
              <h1 className="text-xl font-extrabold">{me.displayName}</h1>
            </div>
          </div>
          <div className="flex gap-1 rounded-2xl bg-white/70 p-1 shadow-sm" role="tablist">
            {(
              [
                ["reviews", `Миний review${reviews ? ` (${reviews.length})` : ""}`],
                ["saved", `Хадгалсан газрууд${saved ? ` (${saved.length})` : ""}`],
              ] as [Tab, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                role="tab"
                aria-selected={tab === id}
                onClick={() => pick(id)}
                className={`flex-1 rounded-xl py-2.5 text-sm font-bold transition ${tab === id ? "bg-ink text-white shadow" : "text-zinc-500 hover:text-ink"}`}
              >
                {label}
              </button>
            ))}
          </div>
          {tab === "reviews" && (
            <div data-testid="my-reviews" className="space-y-3">
              {reviews === null && <p className="text-center text-sm text-zinc-400">Ачаалж байна…</p>}
              {reviews?.length === 0 && <p className="card p-6 text-center text-sm text-zinc-500">Та одоохондоо review үлдээгээгүй байна. Chat-аас газар, бараа олоод review үлдээгээрэй.</p>}
              {reviews?.map((r) => <ReviewItem key={r.id} review={r} />)}
            </div>
          )}
          {tab === "saved" && (
            <div data-testid="saved-places" className="space-y-2">
              {saved === null && <p className="text-center text-sm text-zinc-400">Ачаалж байна…</p>}
              {saved?.length === 0 && <p className="card p-6 text-center text-sm text-zinc-500">Хадгалсан газар алга. Газрын хуудсанд "🔖 Хадгалах" товчийг дарна уу.</p>}
              {saved?.map((p) => <PlaceCard key={p.id} place={p} from="saved" />)}
            </div>
          )}
          <div className="card space-y-2 p-5 text-sm text-zinc-600">
            <p className="font-bold text-ink">Нууцлал</p>
            <p>Chat-ын мессеж серверт хадгалагдахгүй. Зөвхөн таны зөвшөөрч нийтэлсэн review хадгалагдана.</p>
          </div>
          <button
            onClick={async () => {
              leaving.current = true;
              await logout();
              router.replace("/");
            }}
            className="w-full rounded-2xl border border-red-100 bg-white py-3.5 font-bold text-red-600 transition hover:bg-red-50"
          >
            Гарах
          </button>
        </div>
      )}
    </Shell>
  );
}
