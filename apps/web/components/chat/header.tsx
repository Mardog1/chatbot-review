import { EMERGENCY_NUMBER } from "@/lib/emergency";
import { useT } from "@/lib/i18n";

/** Chat-ын дээд мөр: цэс (утас), гарчиг, 103, шинэ chat (утас). */
export function ChatHeader(props: {
  title: string;
  archivedCount: number;
  busy: boolean;
  canStartNew: boolean;
  onOpenHistory: () => void;
  onNew: () => void;
}) {
  const { title, archivedCount, busy, canStartNew, onOpenHistory, onNew } = props;
  const t = useT();
  return (
    <div
      data-testid="chat-header"
      className="app-bg sticky top-0 z-20 -mx-3 flex items-center gap-2 px-3 pb-2 pt-[max(env(safe-area-inset-top),0.6rem)] md:mx-0 md:px-1 md:pt-3"
    >
      <button
        type="button"
        data-testid="chat-history-open"
        onClick={onOpenHistory}
        disabled={busy}
        aria-label={t.chat.menu(archivedCount)}
        className="relative grid size-10 place-items-center rounded-xl text-zinc-700 transition hover:bg-zinc-100 disabled:opacity-40 md:hidden"
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <path d="M4 7h16M4 12h16M4 17h16" />
        </svg>
        {archivedCount > 0 && (
          <span className="absolute right-1 top-1 grid size-4 place-items-center rounded-full bg-brand text-[9px] font-bold text-white">
            {archivedCount}
          </span>
        )}
      </button>
      <div className="min-w-0 flex-1">
        <p className="truncate font-display text-[15px] font-semibold md:text-base">{title}</p>
        <p className="hidden truncate text-xs text-zinc-500 sm:block">{t.chat.headerSub}</p>
      </div>
      {/* Яаралтай тусламж үргэлж харагдана (эзэмшигч 2026-12-21): үгийн жагсаалт бүх өгүүлбэрийг танихгүй. */}
      <a
        href={`tel:${EMERGENCY_NUMBER}`}
        data-testid="call-103"
        aria-label={t.chat.call103}
        title={t.chat.call103Title}
        className="flex h-9 shrink-0 items-center gap-1 rounded-full border border-red-200 px-3 text-xs font-bold text-red-600 transition hover:bg-red-50 dark:border-red-900 dark:text-red-400 dark:hover:bg-red-950/40"
      >
        🚑 {EMERGENCY_NUMBER}
      </a>
      <button
        type="button"
        data-testid="new-chat"
        onClick={onNew}
        disabled={!canStartNew}
        aria-label={t.chat.newChat}
        className="flex h-9 items-center gap-1 rounded-full bg-[#5eead4] px-3.5 text-xs font-semibold text-[#053b35] transition hover:brightness-105 disabled:opacity-40 md:hidden"
      >
        {t.chat.newShort}
      </button>
    </div>
  );
}
