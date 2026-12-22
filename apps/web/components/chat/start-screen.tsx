import { useState } from "react";
import { StarBot } from "@/components/brand";
import { type StartCard, VISIBLE_CARDS } from "@/lib/chat/start-cards";
import { useT } from "@/lib/i18n";

const TEST_ID = { chosen: "interest-chip", suggested: "suggested-chip", starter: "suggestion" } as const;

/** Ярилцаж эхлэхээс өмнөх дэлгэц: мэндчилгээ ба асуултын картууд. */
export function StartScreen({ name, cards, onAsk }: { name: string; cards: StartCard[]; onAsk: (q: string) => void }) {
  const t = useT();
  const [showAll, setShowAll] = useState(false);
  const hasChosen = cards.some((c) => c.kind === "chosen");
  return (
    <div className="animate-fade-up flex flex-1 flex-col justify-center py-6 text-center md:py-8">
      <StarBot className="star-glow animate-pop mx-auto block size-16" />
      <h1 className="mt-5 text-[26px] font-medium tracking-tight md:text-3xl">{t.chat.hello(name)}</h1>
      <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-zinc-500">{t.chat.startText}</p>
      {hasChosen && (
        <div data-testid="my-interests" className="mt-7 mb-2 flex items-center justify-between px-1 text-left">
          <p className="text-xs font-semibold text-zinc-500">{t.chat.interests}</p>
          <a href="/me?tab=interests" className="text-xs font-semibold text-zinc-500 hover:text-brand">
            {t.common.edit}
          </a>
        </div>
      )}
      <div className={`${hasChosen ? "" : "mt-7"} grid grid-cols-2 gap-2.5 text-left sm:grid-cols-3`}>
        {cards.map((c, i) => (
          <button
            key={c.key}
            type="button"
            data-testid={TEST_ID[c.kind]}
            onClick={() => onAsk(c.q)}
            className={`${i >= VISIBLE_CARDS && !showAll ? "hidden" : "flex"} app-card group relative flex-col items-start gap-1.5 p-3.5 text-left transition hover:-translate-y-0.5 ${c.kind === "suggested" ? "border-dashed" : ""}`}
          >
            {c.kind === "suggested" && (
              <span className="absolute right-2.5 top-2.5 rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-semibold text-brand">
                {t.chat.forYou}
              </span>
            )}
            <span className="app-icon size-8 text-base" aria-hidden="true">
              {c.icon}
            </span>
            <span data-testid="card-title" className="mt-1 text-[13px] font-semibold leading-snug">
              {c.title}
            </span>
            <span className="text-xs leading-snug text-zinc-500">{c.desc}</span>
          </button>
        ))}
      </div>
      {cards.length > VISIBLE_CARDS && !showAll && (
        <button
          type="button"
          data-testid="show-all-cards"
          onClick={() => setShowAll(true)}
          className="mx-auto mt-3 rounded-full px-4 py-2 text-sm font-semibold text-zinc-500 hover:text-brand"
        >
          {t.chat.showAll(cards.length - VISIBLE_CARDS)}
        </button>
      )}
    </div>
  );
}
