import { useT } from "@/lib/i18n";
import { StarIcon } from "./icons";

export function Stars({ value, size = 16 }: { value: number; size?: number }) {
  const t = useT();
  return (
    <span className="inline-flex items-center text-amber-400" role="img" aria-label={t.review.stars(value)}>
      {[1, 2, 3, 4, 5].map((i) => (
        <StarIcon
          key={i}
          filled={i <= Math.round(value)}
          width={size}
          height={size}
          className={i <= Math.round(value) ? "" : "text-zinc-300"}
        />
      ))}
    </span>
  );
}

export function RatingBadge({ rating }: { rating: { avg: number; count: number } | null }) {
  const t = useT();
  if (!rating) return <span className="text-xs text-zinc-500">{t.place.noRating}</span>;
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-bold text-amber-700">
      <StarIcon filled width={13} height={13} className="text-amber-400" />
      {rating.avg.toFixed(1)}
      <span className="font-medium rating-count text-amber-700/80">({rating.count})</span>
    </span>
  );
}
