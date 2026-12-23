"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Composer, useRotation } from "@/components/chat/composer";
import { ChatHeader } from "@/components/chat/header";
import { BotMessage, type MessageActions, UserMessage } from "@/components/chat/message";
import { NewChatDialog } from "@/components/chat/new-chat-dialog";
import { StartScreen } from "@/components/chat/start-screen";
import { VisitAsk } from "@/components/chat/visit-ask";
import { ChatHistoryDrawer, ChatSidebar } from "@/components/chat-history";
import { LocationChip } from "@/components/location-chip";
import { ReviewSheet } from "@/components/review-sheet";
import { Shell } from "@/components/shell";
import { useAuth } from "@/lib/auth";
import type { Category, ProductCategory } from "@/lib/categories";
import { useStartCards } from "@/lib/chat/start-cards";
import { isYesNo, type Msg } from "@/lib/chat/types";
import { useChatStore } from "@/lib/chat/use-chat-store";
import { useLocationPrompts } from "@/lib/chat/use-location-prompts";
import { useSend } from "@/lib/chat/use-send";
import { chatTitle, displayTitle } from "@/lib/chat-archive";
import { useT } from "@/lib/i18n";
import { useLocation } from "@/lib/location";
import { completeChips, followUpChips } from "@/lib/suggest";
import type { Place, Product } from "@/lib/types";

const TOAST_MS = 3500;

/** Дараагийн алхмын санал гаргахад: байршлын хариу ("Тийм", "📍 ...") биш, энэ ярианы жинхэнэ асуултууд (сүүлийнх нь төгсгөлд). */
const userQuestions = (msgs: Msg[]) =>
  msgs.filter((m) => m.role === "user" && !m.text.startsWith("📍") && !isYesNo(m.text)).map((m) => m.text);

/** Сүүлийн хариунд харуулсан карт: газрын ангилал эсвэл "product". */
function lastShown(msgs: Msg[]): Category | "product" | null {
  for (const part of msgs[msgs.length - 1]?.parts ?? []) {
    if (part.kind === "products" || part.kind === "product_review") return "product";
    if (part.kind === "places" && part.items[0]) return part.items[0].category;
  }
  return null;
}

function scrollToBottom() {
  const el = document.scrollingElement;
  el?.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
}

/** Дээш гүйлгэж уншиж байгаа эсэх ("доош очих" товч харуулахад). */
function useAwayFromBottom(): boolean {
  const [away, setAway] = useState(false);
  useEffect(() => {
    const update = () => {
      const el = document.scrollingElement;
      if (el) setAway(el.scrollHeight - el.scrollTop - el.clientHeight > 240);
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);
  return away;
}

/** Chat хуудас: төлөв нь `lib/chat`-ын hook-уудад, харагдац нь `components/chat`-д. */
export default function ChatPage() {
  const { me, token, loading } = useAuth();
  const router = useRouter();
  const t = useT();
  const { setFromChat } = useLocation();
  const storeKey = me ? `chat:${me.id}` : null;
  const chat = useChatStore(storeKey);
  const { msgs, busy, archive } = chat;
  const answerConfirm = useLocationPrompts(storeKey, chat);
  const { send, retry } = useSend(chat, token);

  const [input, setInput] = useState("");
  const [focused, setFocused] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [askNew, setAskNew] = useState(false);
  const [placeReview, setPlaceReview] = useState<Place | null>(null);
  // Бараанд review: бүртгэлтэй бараа эсвэл шинээр (нэрийг нь бичнэ).
  const [productReview, setProductReview] = useState<{ product?: Product; category?: ProductCategory | null } | null>(
    null,
  );
  const [toast, setToast] = useState<string | null>(null);

  const started = msgs.some((m) => m.role === "user");
  const cards = useStartCards(token, !started);
  const tick = useRotation(focused || input !== "");
  const awayFromBottom = useAwayFromBottom();
  // Бичиж байвал таарах санал, ярилцаж эхэлсэн бол дараагийн алхам; эхний дэлгэцэд картууд байгаа тул хоосон.
  const followUps = started ? followUpChips(userQuestions(msgs), lastShown(msgs), tick, t) : [];
  const chips = input.trim() ? completeChips(input, t) : followUps;

  useEffect(() => {
    if (!loading && !me) router.replace("/login?next=/chat");
  }, [loading, me, router]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), TOAST_MS);
    return () => clearTimeout(timer);
  }, [toast]);

  // Хуудсыг хамгийн доош гүйлгэнэ: бичих талбар (sticky) сүүлийн хариуг далдлахгүй (INCIDENTS 2026-12-19).
  // Ярилцаж эхлээгүй үед гүйлгэхгүй: толгой мэндчилгээг дардаг байсан (эзэмшигчийн screenshot 2026-12-21).
  // biome-ignore lint/correctness/useExhaustiveDependencies: мессеж, санал өөрчлөгдөх бүрт өндөр нь өөрчлөгддөг
  useEffect(() => {
    if (started) scrollToBottom();
  }, [msgs, busy, chips.length, started]);

  if (loading || !me) {
    return (
      <Shell>
        <p className="mt-20 text-center text-zinc-400">{t.common.loading}</p>
      </Shell>
    );
  }

  const ask = (text: string) => {
    setInput("");
    void send(text);
  };
  const startNew = (keep: boolean) => {
    chat.startNew(keep);
    setPlaceReview(null);
    setAskNew(false);
  };
  const actions: MessageActions = {
    onRetry: retry,
    onConfirm: answerConfirm,
    onChoose: (c) => {
      setFromChat(c.lat, c.lng, c.label);
      void send(`📍 ${c.label}`, c);
    },
    onReviewPlace: setPlaceReview,
    onReviewProduct: setProductReview,
  };
  const history = {
    list: archive,
    canNew: started && !busy,
    onNew: () => setAskNew(true),
    onDelete: chat.deleteArchived,
    onOpen: (id: string) => {
      chat.openArchived(id);
      setPlaceReview(null);
      setHistoryOpen(false);
    },
  };

  return (
    <Shell sidebar={<ChatSidebar {...history} />}>
      <ChatHeader
        title={started ? displayTitle(chatTitle(msgs), t) : t.chat.botName}
        archivedCount={archive.length}
        busy={busy}
        canStartNew={history.canNew}
        onOpenHistory={() => setHistoryOpen(true)}
        onNew={history.onNew}
      />
      <ChatHistoryDrawer {...history} open={historyOpen} onClose={() => setHistoryOpen(false)} />
      {askNew && <NewChatDialog onStart={startNew} onCancel={() => setAskNew(false)} />}

      <main className="app-panel -mx-3 flex min-h-[calc(100dvh-3.5rem)] flex-col rounded-t-2xl px-3 md:mx-0 md:mb-3 md:min-h-[calc(100dvh-4.75rem)] md:rounded-2xl md:px-6">
        <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col">
          <div className="pt-3">
            <LocationChip />
          </div>
          <VisitAsk token={token} onDone={setToast} />
          {!started && <StartScreen name={me.displayName.split(" ")[0]!} cards={cards} onAsk={ask} />}
          <div className={`space-y-3 ${msgs.length ? "pb-3" : ""} ${started ? "mt-4 flex-1" : ""}`} aria-live="polite">
            {msgs.map((m) =>
              m.role === "user" ? (
                <UserMessage key={m.id} text={m.text} />
              ) : (
                <BotMessage key={m.id} msg={m} busy={busy} actions={actions} />
              ),
            )}
          </div>
          <div className="sticky bottom-0 mt-4 pb-[max(env(safe-area-inset-bottom),0.75rem)] md:pb-4">
            {awayFromBottom && (
              <button
                type="button"
                data-testid="scroll-bottom"
                aria-label={t.chat.scrollBottom}
                onClick={scrollToBottom}
                className="app-card animate-pop absolute -top-14 right-1 grid size-11 place-items-center rounded-full text-xl text-brand shadow-lg transition hover:scale-105"
              >
                ↓
              </button>
            )}
            <Composer
              input={input}
              chips={chips}
              tick={tick}
              busy={busy}
              onInput={setInput}
              onFocusChange={setFocused}
              onSend={ask}
            />
          </div>
        </div>
      </main>

      {productReview && (
        <ReviewSheet
          product={productReview.product}
          newProduct={productReview.product ? undefined : { category: productReview.category }}
          onClose={() => setProductReview(null)}
          onDone={() => setToast(t.review.toast)}
        />
      )}
      {placeReview && (
        <ReviewSheet place={placeReview} onClose={() => setPlaceReview(null)} onDone={() => setToast(t.review.toast)} />
      )}
      {toast && (
        <div
          role="status"
          className="animate-fade-up fixed inset-x-0 top-20 z-50 mx-auto w-fit rounded-2xl bg-ink px-5 py-3 text-sm font-bold text-white shadow-xl"
        >
          {toast}
        </div>
      )}
    </Shell>
  );
}
