import { useT } from "@/lib/i18n";
import type { Review } from "@/lib/types";
import { Stars } from "./stars";

/** Хэрэглэгчийн өөрийн бичсэн review, засах товчтой. `thanks`: дөнгөж нийтэлсэн эсвэл шинэчилсэн. */
export function MyReviewCard({
  review,
  thanks,
  onEdit,
}: {
  review: Review;
  thanks: null | "new" | "edit";
  onEdit: () => void;
}) {
  const t = useT();
  return (
    <div data-testid="my-review" className="card p-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-semibold">
          {thanks === "edit" ? t.review.updated : thanks === "new" ? t.review.posted : t.review.yours}
        </p>
        <button
          type="button"
          data-testid="review-edit"
          onClick={onEdit}
          className="rounded-full border border-zinc-200 px-3.5 py-1.5 text-sm font-semibold text-zinc-700 transition hover:border-brand hover:text-brand"
        >
          ✏️ {t.common.edit}
        </button>
      </div>
      <div className="mt-2">
        <Stars value={review.rating} size={18} />
      </div>
      {review.body && <p className="mt-2 whitespace-pre-line text-sm text-zinc-600">{review.body}</p>}
      <p className="mt-2 text-xs text-zinc-500">{review.anonymous ? t.review.postedAnonymous : t.review.postedNamed}</p>
    </div>
  );
}
