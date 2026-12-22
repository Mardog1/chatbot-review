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
import { useT } from "@/lib/i18n";
import type { Product, Review } from "@/lib/types";

export default function ProductPage() {
  const { id } = useParams<{ id: string }>();
  const { token, loading } = useAuth();
  const router = useRouter();
  const t = useT();
  const [data, setData] = useState<{ product: Product; reviews: Review[]; myReview?: Review | null } | null>(null);
  const [missing, setMissing] = useState(false);
  const [fromChat, setFromChat] = useState(false);
  useEffect(() => {
    setFromChat(new URLSearchParams(window.location.search).get("from") === "chat");
  }, []);

  const load = useCallback(() => {
    api<{ product: Product; reviews: Review[]; myReview?: Review | null }>(`/products/${id}`, { token })
      .then(setData)
      .catch(() => setMissing(true));
  }, [id, token]);

  useEffect(() => {
    if (!loading) load();
  }, [loading, load]);

  const meta = data ? productMeta(data.product.category) : null;
  return (
    <Shell>
      <Link
        href={fromChat ? "/chat" : "/"}
        data-testid="back-link"
        className="mt-4 inline-flex items-center gap-1 text-sm font-bold text-zinc-500 hover:text-brand"
      >
        <BackIcon width={16} height={16} /> {fromChat ? t.nav.backToChat : t.nav.home}
      </Link>
      {missing && <p className="card mt-4 p-6 text-center text-zinc-500">{t.product.notFound}</p>}
      {data && meta && (
        <>
          <section className="card mt-3 overflow-hidden">
            <div className={`cat-tint bg-gradient-to-br p-6 ${meta.tint}`} style={accentStyle(meta)}>
              <span className="text-5xl">{meta.emoji}</span>
              <h1 className="mt-3 text-2xl font-semibold text-ink">{data.product.name}</h1>
              <p className="text-sm font-semibold opacity-80">
                {data.product.brand ? `${data.product.brand} · ` : ""}
                {t.productCategory[data.product.category]}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 p-5 text-sm text-zinc-600">
              <RatingBadge rating={data.product.rating} />
              <span className="text-xs text-zinc-400">{t.product.ratedByUsers}</span>
            </div>
          </section>
          <h2 className="mt-6 text-lg font-semibold">{t.place.reviews(data.reviews.length)}</h2>
          <div className="mt-3 space-y-3">
            <ReviewSheet
              inline
              existing={data.myReview ?? null}
              product={data.product}
              onDone={load}
              onNeedLogin={() => router.push(`/login?next=/products/${id}`)}
            />
            {data.reviews.length === 0 && <p className="p-2 text-center text-sm text-zinc-500">{t.place.noReviews}</p>}
            {/* Өөрийн review дээд талд "Таны review" хэсэгт байгаа тул жагсаалтад давхар харуулахгүй. */}
            {data.reviews
              .filter((r) => !r.mine)
              .map((r) => (
                <ReviewItem key={r.id} review={r} showPlace={false} />
              ))}
          </div>
        </>
      )}
    </Shell>
  );
}
