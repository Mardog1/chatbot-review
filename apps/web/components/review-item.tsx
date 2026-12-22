"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { categoryMeta, productMeta, timeAgo } from "@/lib/categories";
import { useT } from "@/lib/i18n";
import type { Review } from "@/lib/types";
import { ArrowUpIcon, MaskIcon } from "./icons";
import { Stars } from "./stars";

export function ReviewItem({ review, showPlace = true }: { review: Review; showPlace?: boolean }) {
  const { token, me } = useAuth();
  const router = useRouter();
  const t = useT();
  const [score, setScore] = useState(review.score);
  const [voted, setVoted] = useState(review.voted);

  async function vote() {
    if (!me) {
      router.push(`/login?next=${encodeURIComponent(location.pathname)}`);
      return;
    }
    const on = !voted;
    setVoted(on);
    setScore((s) => s + (on ? 1 : -1));
    try {
      const r = await api<{ score: number; voted: boolean }>(`/reviews/${review.id}/vote`, {
        method: "POST",
        token,
        body: JSON.stringify({ on }),
      });
      setScore(r.score);
      setVoted(r.voted);
    } catch {
      setVoted(!on);
      setScore((s) => s + (on ? -1 : 1));
    }
  }

  const meta = review.place ? categoryMeta(review.place.category) : null;
  return (
    <article data-testid="review" className="card animate-fade-up flex gap-3 p-4">
      <button
        type="button"
        onClick={vote}
        aria-pressed={voted}
        aria-label={t.review.upvote}
        className={`flex h-fit shrink-0 flex-col items-center rounded-2xl px-2.5 py-2 text-xs font-extrabold transition ${
          voted
            ? "bg-brand-gradient text-white shadow-md shadow-teal-700/30"
            : "bg-zinc-50 text-zinc-500 hover:bg-teal-50 hover:text-brand"
        }`}
      >
        <ArrowUpIcon width={18} height={18} />
        <span data-testid="score">{score}</span>
      </button>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 text-sm">
          <span
            className={`grid size-7 shrink-0 place-items-center rounded-full text-xs font-bold ${
              review.anonymous ? "bg-zinc-800 text-white" : "bg-gradient-to-br from-teal-400 to-emerald-500 text-white"
            }`}
          >
            {review.anonymous ? <MaskIcon width={15} height={15} /> : review.author.slice(0, 1).toUpperCase()}
          </span>
          <span className="truncate font-bold" data-testid="author">
            {review.anonymous ? t.review.anonymousUser : review.author}
          </span>
          <span className="shrink-0 text-xs text-zinc-400">· {timeAgo(review.createdAt, t)}</span>
        </div>
        {showPlace && review.place && meta && (
          <Link
            href={`/places/${review.place.id}`}
            className="mt-2 inline-flex max-w-full items-center gap-1.5 rounded-full bg-zinc-50 px-2.5 py-1 text-xs font-bold text-zinc-700 hover:bg-teal-50 hover:text-brand"
          >
            <span>{meta.emoji}</span>
            <span className="truncate">{review.place.name}</span>
          </Link>
        )}
        {showPlace && review.product && (
          <Link
            href={`/products/${review.product.id}`}
            data-testid="review-product"
            className="mt-2 inline-flex max-w-full items-center gap-1.5 rounded-full bg-rose-50 px-2.5 py-1 text-xs font-bold text-rose-800 hover:bg-teal-50 hover:text-brand"
          >
            <span>{productMeta(review.product.category).emoji}</span>
            <span className="truncate">
              {review.product.brand ? `${review.product.brand} · ` : ""}
              {review.product.name}
            </span>
          </Link>
        )}
        <div className="mt-2">
          <Stars value={review.rating} />
        </div>
        {review.body && (
          <p className="mt-1.5 whitespace-pre-line break-words text-[15px] leading-relaxed text-zinc-700">
            {review.body}
          </p>
        )}
      </div>
    </article>
  );
}
