import Link from "next/link";
import { accentStyle, categoryMeta, formatDistance } from "@/lib/categories";
import { useT } from "@/lib/i18n";
import type { Place } from "@/lib/types";
import { rememberVisit } from "@/lib/visit-ask";
import { PinIcon, StarIcon } from "./icons";
import { RatingBadge } from "./stars";

/** `from` = "chat" | "me" | "saved" бол газрын хуудаснаас тэнд буцна. */
export function PlaceCard({
  place,
  onReview,
  from,
}: {
  place: Place;
  onReview?: () => void;
  from?: "chat" | "me" | "saved";
}) {
  const t = useT();
  const meta = categoryMeta(place.category);
  const dist = formatDistance(place.distanceM, t);
  return (
    <div
      data-testid="place-card"
      className="card place-accent animate-fade-up flex items-center gap-3 p-3 transition"
      style={accentStyle(meta)}
    >
      <span
        className={`grid size-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br text-2xl cat-tint ${meta.tint}`}
        style={accentStyle(meta)}
      >
        {meta.emoji}
      </span>
      <Link
        href={`/places/${place.id}${from ? `?from=${from}` : ""}`}
        onClick={() => from === "chat" && rememberVisit(place)}
        className="min-w-0 flex-1"
      >
        <p className="line-clamp-2 font-bold leading-snug">{place.name}</p>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-zinc-500">
          <RatingBadge rating={place.rating} />
          {dist && (
            <span className="inline-flex items-center gap-0.5">
              <PinIcon width={12} height={12} /> {dist}
            </span>
          )}
          <span>{t.category[meta.id]}</span>
          {place.verified === false && (
            <span
              data-testid="unverified"
              title={t.place.unverifiedTitle}
              className="rounded-full bg-amber-50 px-1.5 py-0.5 font-bold text-amber-800"
            >
              {t.place.unverified}
            </span>
          )}
          {place.open24 && (
            <span data-testid="open24" className="rounded-full bg-indigo-50 px-1.5 py-0.5 font-bold text-indigo-700">
              {place.open24Assumed ? t.place.usually24 : "🌙 24/7"}
            </span>
          )}
        </div>
      </Link>
      {place.verified === false && place.phone && (
        <a
          data-testid="call-place"
          href={`tel:${place.phone.replace(/\s/g, "")}`}
          onClick={() => from === "chat" && rememberVisit(place)}
          aria-label={`${t.place.unverifiedTitle}: ${place.phone}`}
          className="flex shrink-0 items-center rounded-full border border-zinc-200 bg-white px-3 py-1.5 text-xs font-bold text-brand transition hover:bg-teal-50"
        >
          {t.place.call}
        </a>
      )}
      {onReview && (
        <button
          type="button"
          onClick={onReview}
          aria-label={t.review.leave}
          className="flex shrink-0 items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-700 transition hover:bg-amber-100"
        >
          <StarIcon filled width={14} height={14} className="text-amber-400" />
          {t.review.short}
        </button>
      )}
    </div>
  );
}
