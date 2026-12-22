import Link from "next/link";
import { accentStyle, productMeta } from "@/lib/categories";
import { useT } from "@/lib/i18n";
import type { Product } from "@/lib/types";
import { StarIcon } from "./icons";
import { RatingBadge } from "./stars";

/** Барааны карт: нэр, брэнд, манай хэрэглэгчдийн үнэлгээ, нэг бодит сэтгэгдэл. */
export function ProductCard({ product, onReview, from }: { product: Product; onReview?: () => void; from?: "chat" }) {
  const t = useT();
  const meta = productMeta(product.category);
  const quote = product.reviews?.find((r) => r.body)?.body;
  return (
    <div data-testid="product-card" className="card animate-fade-up flex items-center gap-3 p-3">
      <span
        className={`grid size-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br text-2xl cat-tint ${meta.tint}`}
        style={accentStyle(meta)}
      >
        {meta.emoji}
      </span>
      <Link href={`/products/${product.id}${from ? `?from=${from}` : ""}`} className="min-w-0 flex-1">
        <p className="line-clamp-2 font-bold leading-snug">
          {product.brand ? <span className="text-zinc-500">{product.brand} · </span> : null}
          {product.name}
        </p>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-zinc-500">
          <RatingBadge rating={product.rating} />
          <span>{t.productCategory[meta.id]}</span>
        </div>
        {quote && <p className="mt-1 line-clamp-2 text-xs italic text-zinc-500">“{quote}”</p>}
      </Link>
      {onReview && (
        <button
          type="button"
          onClick={onReview}
          aria-label={t.review.leave}
          className="flex shrink-0 flex-col items-center gap-0.5 rounded-2xl bg-amber-50 px-3 py-2 text-[11px] font-bold text-amber-700 transition hover:bg-amber-100"
        >
          <StarIcon filled width={18} height={18} className="text-amber-400" />
          {t.review.short}
        </button>
      )}
    </div>
  );
}
