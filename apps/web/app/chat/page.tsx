"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { PinIcon, SendIcon, SparkIcon } from "@/components/icons";
import { PlaceCard } from "@/components/place-card";
import { PlaceMap } from "@/components/place-map";
import { ReviewSheet } from "@/components/review-sheet";
import { Shell } from "@/components/shell";
import { useAuth } from "@/lib/auth";
import type { Place } from "@/lib/types";

interface Msg {
  id: number;
  role: "user" | "assistant";
  text: string; // түүхэнд илгээх бүтэн текст
  parts?: ({ kind: "text"; v: string } | { kind: "places"; items: Place[] })[]; // ирсэн дарааллаар харуулна
  reviewAsk?: boolean;
  source?: string;
  pending?: boolean;
}

type ChatEvent =
  | { t: "meta"; source: string; reason?: string }
  | { t: "text"; v: string }
  | { t: "places"; items: Place[] }
  | { t: "review_ask" }
  | { t: "error"; code: string }
  | { t: "done" };

const SUGGESTIONS = ["⛽ Ойрхон шатахуун", "🍜 Үнэлгээ сайтай хоолны газар", "☕ Кофе шоп", "💄 Гоо сайхны дэлгүүр"];

export default function ChatPage() {
  const { me, token, loading } = useAuth();
  const router = useRouter();
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [loc, setLoc] = useState<{ lat: number; lng: number } | null>(null);
  const [reviewFor, setReviewFor] = useState<Place | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const idRef = useRef(0);

  useEffect(() => {
    if (!loading && !me) router.replace("/login?next=/chat");
  }, [loading, me, router]);

  // Байршлын зөвшөөрөл аль хэдийн өгсөн бол автоматаар авна; үгүй бол товчоор асууна.
  const askLocation = () =>
    navigator.geolocation?.getCurrentPosition(
      (p) => setLoc({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => setLoc(null),
      { maximumAge: 300_000, timeout: 8000 },
    );
  useEffect(() => {
    navigator.permissions
      ?.query({ name: "geolocation" })
      .then((s) => s.state === "granted" && askLocation())
      .catch(() => {});
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [msgs]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  async function send(text: string) {
    const content = text.trim();
    if (!content || busy || !token) return;
    const userMsg: Msg = { id: ++idRef.current, role: "user", text: content };
    const botId = ++idRef.current;
    const history = [...msgs, userMsg].filter((m) => m.text).slice(-10).map((m) => ({ role: m.role, content: m.text }));
    setMsgs((m) => [...m, userMsg, { id: botId, role: "assistant", text: "", pending: true }]);
    setInput("");
    setBusy(true);

    const update = (fn: (m: Msg) => Msg) => setMsgs((all) => all.map((m) => (m.id === botId ? fn(m) : m)));
    const apply = (e: ChatEvent) => {
      if (e.t === "meta") update((m) => ({ ...m, source: e.source }));
      else if (e.t === "text")
        update((m) => {
          const parts = [...(m.parts ?? [])];
          const last = parts[parts.length - 1];
          if (last?.kind === "text") parts[parts.length - 1] = { kind: "text", v: last.v + e.v };
          else parts.push({ kind: "text", v: e.v });
          return { ...m, pending: false, text: m.text + (last?.kind === "places" ? "\n" : "") + e.v, parts };
        });
      else if (e.t === "places") update((m) => ({ ...m, pending: false, parts: [...(m.parts ?? []), { kind: "places", items: e.items }] }));
      else if (e.t === "review_ask") update((m) => ({ ...m, reviewAsk: true }));
    };

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${token}`, "x-requested-with": "chatbot" },
        body: JSON.stringify({ messages: history, location: loc ?? undefined }),
      });
      if (!res.ok || !res.body) {
        apply({ t: "text", v: res.status === 429 ? "Хэт олон мессеж илгээлээ. Түр хүлээнэ үү." : "Уучлаарай, алдаа гарлаа. Дахин оролдоно уу." });
        return;
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        let nl: number;
        while ((nl = buf.indexOf("\n")) >= 0) {
          const line = buf.slice(0, nl).trim();
          buf = buf.slice(nl + 1);
          if (line) apply(JSON.parse(line) as ChatEvent);
        }
      }
    } catch {
      apply({ t: "text", v: "Сүлжээний алдаа. Дахин оролдоно уу." });
    } finally {
      update((m) => ({ ...m, pending: false }));
      setBusy(false);
    }
  }

  if (loading || !me) return <Shell><p className="mt-20 text-center text-zinc-400">Ачаалж байна…</p></Shell>;

  return (
    <Shell>
      <div className="flex min-h-[calc(100dvh-12rem)] flex-col">
        <div className="mt-3 flex justify-center">
          <button
            onClick={askLocation}
            className="inline-flex items-center gap-1.5 rounded-full bg-white/80 px-3 py-1.5 text-xs font-bold text-zinc-600 shadow-sm hover:text-brand"
          >
            <PinIcon width={14} height={14} className={loc ? "text-brand" : ""} />
            {loc ? "Таны байршлаар хайж байна" : "Байршил: хотын төв · Миний байршлыг ашиглах"}
          </button>
        </div>

        {msgs.length === 0 && (
          <div className="animate-fade-up mt-10 text-center">
            <span className="mx-auto grid size-16 place-items-center rounded-3xl bg-brand-gradient text-white shadow-xl shadow-teal-700/30">
              <SparkIcon width={30} height={30} />
            </span>
            <h1 className="mt-4 text-2xl font-extrabold">Юу хайж байна?</h1>
            <p className="mt-1 text-sm text-zinc-500">Ойрхон газрыг бусдын review-д тулгуурлан санал болгоно.</p>
            <div className="mt-6 flex flex-wrap justify-center gap-2">
              {SUGGESTIONS.map((s) => (
                <button key={s} onClick={() => send(s.slice(s.indexOf(" ") + 1))} className="card px-4 py-2.5 text-sm font-bold transition hover:-translate-y-0.5 hover:text-brand">
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="mt-4 flex-1 space-y-3" aria-live="polite">
          {msgs.map((m) =>
            m.role === "user" ? (
              <div key={m.id} className="animate-fade-up flex justify-end">
                <p data-testid="user-msg" className="max-w-[80%] whitespace-pre-line rounded-3xl rounded-br-lg bg-brand-gradient px-4 py-2.5 text-white shadow-md shadow-teal-700/20">
                  {m.text}
                </p>
              </div>
            ) : (
              <div key={m.id} data-testid="bot-msg" data-source={m.source ?? ""} className="animate-fade-up space-y-2">
                {m.pending && (
                  <BotBubble>
                    <span className="typing flex gap-1 py-1.5" aria-label="Бичиж байна">
                      <span />
                      <span />
                      <span />
                    </span>
                  </BotBubble>
                )}
                {m.parts?.map((part, i) =>
                  part.kind === "text" ? (
                    <BotBubble key={i}>
                      <p className="whitespace-pre-line text-[15px] leading-relaxed">{part.v}</p>
                    </BotBubble>
                  ) : (
                    <ChatPlaces key={i} items={part.items} me={loc} onReview={m.reviewAsk ? setReviewFor : undefined} />
                  ),
                )}
              </div>
            ),
          )}
          <div ref={endRef} />
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            send(input);
          }}
          className="glass sticky bottom-24 mt-4 flex items-center gap-2 rounded-3xl border border-white/70 p-1.5 shadow-lg shadow-teal-900/5"
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            maxLength={500}
            placeholder="Жишээ: ойрхон шатахуун…"
            aria-label="Мессеж"
            data-testid="chat-input"
            className="min-w-0 flex-1 bg-transparent px-3 py-2.5 outline-none placeholder:text-zinc-400"
          />
          <button
            type="submit"
            disabled={busy || !input.trim()}
            aria-label="Илгээх"
            className="grid size-11 place-items-center rounded-2xl bg-brand-gradient text-white shadow-md transition hover:brightness-110 disabled:opacity-40"
          >
            <SendIcon />
          </button>
        </form>
      </div>

      {reviewFor && <ReviewSheet place={reviewFor} onClose={() => setReviewFor(null)} onDone={() => setToast("Review нийтлэгдлээ. Баярлалаа! 🙌")} />}
      {toast && (
        <div role="status" className="animate-fade-up fixed inset-x-0 top-20 z-50 mx-auto w-fit rounded-2xl bg-ink px-5 py-3 text-sm font-bold text-white shadow-xl">
          {toast}
        </div>
      )}
    </Shell>
  );
}

function BotBubble({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-end gap-2">
      <span className="grid size-8 shrink-0 place-items-center rounded-2xl bg-brand-gradient text-xs font-extrabold text-white">О</span>
      <div className="card max-w-[85%] rounded-bl-lg px-4 py-2.5">{children}</div>
    </div>
  );
}

function ChatPlaces({ items, me, onReview }: { items: Place[]; me: { lat: number; lng: number } | null; onReview?: (p: Place) => void }) {
  const [map, setMap] = useState(false);
  return (
    <div className="space-y-2 pl-10">
      {items.map((p) => (
        <PlaceCard key={p.id} place={p} onReview={onReview ? () => onReview(p) : undefined} />
      ))}
      <button
        onClick={() => setMap((v) => !v)}
        aria-expanded={map}
        className="rounded-xl bg-white/80 px-3 py-2 text-xs font-bold text-brand shadow-sm hover:bg-white"
      >
        {map ? "Зургийг хаах" : "🗺️ Зураг дээр харах"}
      </button>
      {map && <PlaceMap places={items} me={me} height={240} />}
    </div>
  );
}
