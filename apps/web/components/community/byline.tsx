import { MaskIcon } from "@/components/icons";
import { timeAgo } from "@/lib/categories";
import { useT } from "@/lib/i18n";

/** Зохиогч ба хугацаа. */
export function Byline({
  author,
  anonymous,
  createdAt,
  tag,
}: {
  author: string;
  anonymous: boolean;
  createdAt: string;
  tag?: string | false;
}) {
  const t = useT();
  return (
    <div className="flex min-w-0 items-center gap-2 text-sm">
      <span
        className={`grid size-7 shrink-0 place-items-center rounded-full text-xs font-bold text-white ${
          anonymous ? "bg-slate-600" : "bg-gradient-to-br from-teal-400 to-emerald-500"
        }`}
      >
        {anonymous ? <MaskIcon width={15} height={15} /> : author.slice(0, 1).toUpperCase()}
      </span>
      <span className="truncate font-bold" data-testid="author">
        {anonymous ? t.review.anonymousUser : author}
      </span>
      {tag && (
        <span className="shrink-0 rounded-full bg-teal-50 px-2 py-0.5 text-[11px] font-bold text-brand">{tag}</span>
      )}
      <span className="shrink-0 text-xs text-zinc-500">· {timeAgo(createdAt, t)}</span>
    </div>
  );
}
