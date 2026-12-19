"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { BackIcon } from "@/components/icons";
import { ReviewItem } from "@/components/review-item";
import { ReviewSheet } from "@/components/review-sheet";
import { Shell } from "@/components/shell";
import { RatingBadge } from "@/components/stars";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { accentStyle, productMeta } from "@/lib/categories";
import type { Product, Review } from "@/lib/types";

export default function ProductPage() {
  const { id } = useParams<{ id: string }>();
  const { me, token, loading } = useAuth();
  const router = useRouter();
  const [data, setData] = useState<{ product: Product; reviews: Review[] } | null>(null);
  const [missing, setMissing] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [fromChat, setFromChat] = useState(false);
  useEffect(() => {
    setFromChat(new URLSearchParams(window.location.search).get("from") === "chat");
  }, []);

  const load = useCallback(() => {
    api<{ product: Product; reviews: Review[] }>(`/products/${id}`, { token })
      .then(setData)
      .catch(() => setMissing(true));
  }, [id, token]);

  useEffect(() => {
    if (!loading) load();
  }, [loading, load]);

  const meta = data ? productMeta(data.product.category) : null;
  return (
    <Shell>
      <Link href={fromChat ? "/chat" : "/"} data-testid="back-link" className="mt-4 inline-flex items-center gap-1 text-sm font-bold text-zinc-500 hover:text-brand">
        <BackIcon width={16} height={16} /> {fromChat ? "Chat руу буцах" : "Community"}
      </Link>
      {missing && <p className="card mt-4 p-6 text-center text-zinc-500">Бараа олдсонгүй.</p>}
      {data && meta && (
        <>
          <section className="card mt-3 overflow-hidden">
            <div className={`cat-tint bg-gradient-to-br p-6 ${meta.tint}`} style={accentStyle(meta)}>
              <span className="text-5xl">{meta.emoji}</span>
              <h1 className="mt-3 text-2xl font-extrabold text-ink">{data.product.name}</h1>
              <p className="text-sm font-semibold opacity-80">
                {data.product.brand ? `${data.product.brand} · ` : ""}
                {meta.label}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 p-5 text-sm text-zinc-600">
              <RatingBadge rating={data.product.rating} />
              <span className="text-xs text-zinc-400">Манай хэрэглэгчдийн үнэлгээ</span>
            </div>
            <div className="px-5 pb-5">
              <button
                onClick={() => (me ? setSheet(true) : router.push(`/login?next=/products/${id}`))}
                className="w-full rounded-2xl bg-brand-gradient py-3.5 font-bold text-white shadow-lg shadow-teal-700/25 transition hover:brightness-110"
              >
                Review үлдээх
              </button>
            </div>
          </section>
          <h2 className="mt-6 text-lg font-extrabold">Review ({data.reviews.length})</h2>
          <div className="mt-3 space-y-3">
            {data.reviews.length === 0 && <p className="card p-6 text-center text-sm text-zinc-500">Анхны review-г та үлдээгээрэй!</p>}
            {data.reviews.map((r) => (
              <ReviewItem key={r.id} review={r} showPlace={false} />
            ))}
          </div>
          {sheet && <ReviewSheet product={data.product} onClose={() => setSheet(false)} onDone={load} />}
        </>
      )}
    </Shell>
  );
}
