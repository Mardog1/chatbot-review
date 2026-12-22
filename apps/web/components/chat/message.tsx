import { useState } from "react";
import { StarBot } from "@/components/brand";
import { OPEN_PICKER } from "@/components/location-chip";
import { PlaceCard } from "@/components/place-card";
import { PlaceMap } from "@/components/place-map";
import { ProductCard } from "@/components/product-card";
import type { ProductCategory } from "@/lib/categories";
import type { Choice, Msg, Part } from "@/lib/chat/types";
import { WHERE_CENTER, WHERE_GPS, WHERE_PICKED, WHERE_TYPED } from "@/lib/chat/use-send";
import { type Messages, useLang, useT } from "@/lib/i18n";
import { useLocation } from "@/lib/location";
import type { Place, Product } from "@/lib/types";

/** Мессеж доторх товчнуудын үйлдэл (chat хуудас хэрэгжүүлнэ). */
export interface MessageActions {
  onRetry: (msgId: number) => void;
  onConfirm: (msgId: number, yes: boolean) => void;
  onChoose: (choice: Choice) => void;
  onReviewPlace: (place: Place) => void;
  onReviewProduct: (target: { product?: Product; category?: ProductCategory | null }) => void;
}

export function UserMessage({ text }: { text: string }) {
  return (
    <div className="animate-fade-up flex justify-end">
      <p
        data-testid="user-msg"
        className="max-w-[80%] whitespace-pre-line rounded-2xl rounded-br-md bg-ink px-4 py-2.5 text-[15px] text-white"
      >
        {text}
      </p>
    </div>
  );
}

export function BotMessage({ msg, busy, actions }: { msg: Msg; busy: boolean; actions: MessageActions }) {
  const t = useT();
  return (
    <div data-testid="bot-msg" data-source={msg.source ?? ""} className="animate-fade-up space-y-2">
      {msg.pending && (
        <BotBubble>
          <span className="typing flex gap-1 py-1.5" role="img" aria-label={t.chat.typing}>
            <span />
            <span />
            <span />
          </span>
        </BotBubble>
      )}
      {msg.cut && (
        <div data-testid="chat-cut" className="flex flex-wrap items-center gap-2 pl-10 text-xs text-zinc-500">
          <span>{t.chat.cut}</span>
          <button
            type="button"
            data-testid="chat-retry"
            disabled={busy}
            onClick={() => actions.onRetry(msg.id)}
            className="app-card rounded-full px-3 py-1.5 font-semibold text-brand disabled:opacity-40"
          >
            {t.chat.retry}
          </button>
        </div>
      )}
      {msg.parts?.map((part, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: хэсгүүд зөвхөн төгсгөлд нэмэгддэг, эрэмбэ солигддоггүй
        <MessagePart key={i} part={part} msg={msg} busy={busy} actions={actions} />
      ))}
    </div>
  );
}

function MessagePart({ part, msg, busy, actions }: { part: Part; msg: Msg; busy: boolean; actions: MessageActions }) {
  const { locate } = useLocation();
  const t = useT();
  switch (part.kind) {
    case "text":
      return (
        <BotBubble>
          <p className="whitespace-pre-line text-[15px] leading-relaxed">{part.v}</p>
        </BotBubble>
      );
    case "places":
      return (
        <PlaceList
          items={part.items}
          where={part.where}
          at={part.at}
          onReview={msg.reviewAsk ? actions.onReviewPlace : undefined}
        />
      );
    case "products":
      return (
        <div className="space-y-2 pl-10">
          {part.items.map((p) => (
            <ProductCard key={p.id} product={p} from="chat" onReview={() => actions.onReviewProduct({ product: p })} />
          ))}
        </div>
      );
    case "emergency":
      return (
        <div className="pl-10">
          <a
            href={`tel:${part.number.replace(/-/g, "")}`}
            data-testid="emergency-call"
            className="inline-flex items-center gap-2 rounded-full bg-red-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-red-700"
          >
            📞 {t.chat.call(part.number)}
          </a>
        </div>
      );
    case "product_review":
      return (
        <div className="pl-10">
          <button
            type="button"
            onClick={() => actions.onReviewProduct({ category: part.category })}
            className="rounded-full bg-amber-400 px-4 py-2 text-sm font-bold text-[#1f1300] shadow-sm transition hover:brightness-105"
          >
            {t.chat.reviewProduct}
          </button>
        </div>
      );
    case "confirm":
      if (part.done) return null;
      return (
        <div className="flex gap-2 pl-10" data-testid="location-confirm">
          <button
            type="button"
            onClick={() => actions.onConfirm(msg.id, true)}
            className="rounded-full bg-brand-gradient px-4 py-2 text-sm font-bold text-white shadow-sm"
          >
            {t.common.yes}
          </button>
          <button
            type="button"
            onClick={() => actions.onConfirm(msg.id, false)}
            className="rounded-full bg-white/90 px-4 py-2 text-sm font-bold text-zinc-600 shadow-sm hover:text-brand"
          >
            {t.common.no}
          </button>
        </div>
      );
    case "choices":
      return (
        <div className="flex flex-wrap gap-2 pl-10" data-testid="location-choices">
          {part.items.map((c) => (
            <button
              key={c.label}
              type="button"
              disabled={busy}
              onClick={() => actions.onChoose(c)}
              className="card px-3 py-2 text-left text-sm font-bold transition hover:-translate-y-0.5 hover:text-brand disabled:opacity-50"
            >
              📍 {c.label}
            </button>
          ))}
        </div>
      );
    case "ask":
      return (
        <div className="flex flex-wrap gap-2 pl-10" data-testid="location-ask">
          <button
            type="button"
            onClick={() => locate()}
            className="rounded-full bg-brand-gradient px-3 py-2 text-xs font-bold text-white shadow-sm"
          >
            {t.chat.useGps}
          </button>
          <button
            type="button"
            onClick={() => window.dispatchEvent(new Event(OPEN_PICKER))}
            className="rounded-full bg-white/90 px-3 py-2 text-xs font-bold text-zinc-600 shadow-sm hover:text-brand"
          >
            {t.location.pick}
          </button>
        </div>
      );
  }
}

function BotBubble({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-end gap-2">
      <StarBot className="star-glow size-8 shrink-0" />
      <div className="bot-bubble max-w-[85%] rounded-2xl rounded-bl-md px-4 py-2.5 text-[15px] leading-relaxed">
        {children}
      </div>
    </div>
  );
}

function fromWhere(where: string, t: Messages): string {
  if (where === WHERE_GPS) return t.chat.fromYou;
  if (where === WHERE_CENTER) return t.chat.fromCenter;
  if (where === WHERE_PICKED) return t.chat.fromPicked;
  return where === WHERE_TYPED ? t.chat.fromTyped : t.chat.fromArea(where);
}
const clock = (at: number, locale: string) =>
  new Date(at).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit", hour12: false });

function PlaceList(props: { items: Place[]; where?: string; at?: number; onReview?: (p: Place) => void }) {
  const { items, where, at, onReview } = props;
  const { loc } = useLocation();
  const { t, locale } = useLang();
  const [map, setMap] = useState(false);
  return (
    <div className="space-y-2 pl-10">
      {where && at && (
        <p data-testid="places-stamp" className="text-[11px] font-semibold text-zinc-500">
          📍 {fromWhere(where, t)} · {clock(at, locale)}
        </p>
      )}
      {items.map((p) => (
        <PlaceCard key={p.id} place={p} from="chat" onReview={onReview ? () => onReview(p) : undefined} />
      ))}
      <button
        type="button"
        onClick={() => setMap((v) => !v)}
        aria-expanded={map}
        className="app-card rounded-full px-3 py-1.5 text-xs font-semibold text-brand"
      >
        {map ? t.chat.hideMap : t.chat.showMap}
      </button>
      {map && <PlaceMap places={items} me={loc.source === "default" ? null : loc} height={260} from="chat" />}
    </div>
  );
}
