"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { SendIcon, SparkIcon } from "@/components/icons";
import { LocationChip, OPEN_PICKER } from "@/components/location-chip";
import { PlaceCard } from "@/components/place-card";
import { PlaceMap } from "@/components/place-map";
import { ReviewSheet } from "@/components/review-sheet";
import { Shell } from "@/components/shell";
import { useAuth } from "@/lib/auth";
import { useLocation } from "@/lib/location";
import type { Place } from "@/lib/types";

interface Msg {
  id: number;
  role: "user" | "assistant";
  text: string; // түүхэнд илгээх бүтэн текст
  parts?: Part[]; // ирсэн дарааллаар харуулна
  reviewAsk?: boolean;
  source?: string;
  pending?: boolean;
}

type Choice = { label: string; lat: number; lng: number };
type Part =
  | { kind: "text"; v: string }
  | { kind: "places"; items: Place[] }
  | { kind: "choices"; items: Choice[] }
  | { kind: "ask" }
  | { kind: "confirm"; label: string; done?: boolean };

type ChatEvent =
  | { t: "meta"; source: string; reason?: string }
  | { t: "text"; v: string }
  | { t: "places"; items: Place[] }
  | { t: "review_ask" }
  | { t: "location_set"; lat: number; lng: number; label: string }
  | { t: "location_choices"; items: Choice[] }
  | { t: "location_ask" }
  | { t: "error"; code: string }
  | { t: "done" };

const SUGGESTIONS = ["⛽ Ойрхон шатахуун", "🍜 Үнэлгээ сайтай хоолны газар", "☕ Кофе шоп", "💄 Гоо сайхны дэлгүүр"];

export default function ChatPage() {
  const { me, token, loading } = useAuth();
  const router = useRouter();
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const { loc: current, locate, setFromChat, ready, outside } = useLocation();
  const loc = current.source === "default" ? null : current;
  const askedRef = useRef(false);
  const [reviewFor, setReviewFor] = useState<Place | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const idRef = useRef(0);
  // Chat-ын түүх: серверт хадгалахгүй (0007), зөвхөн энэ tab-ийн sessionStorage-д. Газрын хуудас руу ороод буцахад үлдэнэ.
  const storeKey = me ? `chat:${me.id}` : null;
  const [restored, setRestored] = useState(false);

  useEffect(() => {
    if (!loading && !me) router.replace("/login?next=/chat");
  }, [loading, me, router]);

  useEffect(() => {
    if (!storeKey) return;
    try {
      const saved = JSON.parse(sessionStorage.getItem(storeKey) ?? "[]") as Msg[];
      if (Array.isArray(saved) && saved.length) {
        setMsgs(saved);
        idRef.current = Math.max(...saved.map((m) => m.id));
      }
    } catch {}
    setRestored(true);
  }, [storeKey]);

  useEffect(() => {
    if (!storeKey || !restored) return;
    try {
      const done = msgs.filter((m) => !m.pending).slice(-40);
      if (done.length) sessionStorage.setItem(storeKey, JSON.stringify(done));
      else sessionStorage.removeItem(storeKey);
    } catch {}
  }, [msgs, storeKey, restored]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [msgs]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  // Chat нээгдэхэд байршлыг нэг удаа баталгаажуулна (дүрмээр, Claude-гүй).
  // GPS байвал "Та X орчим байна уу?", байхгүй бол "хаана байгаагаа бичнэ үү". "Тийм" гэсэн бол байршил 1 км-ээс их өөрчлөгдтөл дахин асуухгүй.
  useEffect(() => {
    if (!storeKey || !restored || !ready || msgs.length) return;
    if (current.source === "manual" || current.source === "chat") return;
    const askedKey = `${storeKey}:asked`;
    let asked: { lat: number; lng: number } | null = null;
    try {
      asked = JSON.parse(sessionStorage.getItem(askedKey) ?? "null");
    } catch {}
    const say = (text: string, extra: Part[] = []) => {
      setMsgs((m) => (m.length ? m : [{ id: ++idRef.current, role: "assistant", text, parts: [{ kind: "text", v: text }, ...extra], source: "rules" }]));
    };
    if (current.source === "default") {
      if (asked && asked.lat === 0) return;
      sessionStorage.setItem(askedKey, JSON.stringify({ lat: 0, lng: 0 }));
      say(`Таны байршил унтраалттай байна. Та хаана байгаагаа chat-аар бичнэ үү (жишээ нь: "1-р хороололд байна").`, [{ kind: "ask" }]);
      return;
    }
    // GPS
    if (asked && asked.lat !== 0 && Math.hypot((asked.lat - current.lat) * 111, (asked.lng - current.lng) * 75) < 1) return;
    if (outside) {
      say("Та Улаанбаатараас гадна байгаа бололтой. Одоогоор зөвхөн Улаанбаатарын газрууд байгаа. Хотын аль хэсэгт хайхаа бичнэ үү (жишээ нь: \"Хархорин зах орчим\"), хаана байгаагаа мэдвэл тэр орчмоос хайна.", [{ kind: "ask" }]);
      sessionStorage.setItem(askedKey, JSON.stringify({ lat: current.lat, lng: current.lng }));
      return;
    }
    let cancelled = false;
    fetch(`/api/places/where?lat=${current.lat}&lng=${current.lng}`)
      .then((r) => (r.ok ? r.json() : { area: null }))
      .catch(() => ({ area: null }))
      .then((d: { area: { name: string } | null }) => {
        if (cancelled) return;
        const rough = (current.accuracyM ?? 0) > 1500;
        const label = d.area?.name ?? "тодорхойлсон байршил";
        const q = d.area ? `Та ${d.area.name} орчим байна уу?` : "Таны байршлыг тодорхойллоо. Зөв үү?";
        say(rough ? `${q} (Байршил ойролцоо тодорхойлогдсон тул шалгая.)` : q, [{ kind: "confirm", label }]);
      });
    return () => {
      cancelled = true;
    };
  }, [storeKey, restored, ready, msgs.length, current.source, current.lat, current.lng, current.accuracyM, outside]);

  function answerConfirm(msgId: number, yes: boolean) {
    setMsgs((all) => {
      const marked = all.map((m) =>
        m.id === msgId ? { ...m, parts: m.parts?.map((p) => (p.kind === "confirm" ? { ...p, done: true } : p)) } : m,
      );
      const userText = yes ? "Тийм" : "Үгүй";
      const botText = yes
        ? "👍 Сайн байна. Юу хайж байна? Жишээ нь: хоол, кофе, шатахуун, эмийн сан."
        : "Ойлголоо. Та хаана байгаагаа бичнэ үү (жишээ нь: \"1-р хороололд байна\"), эсвэл доорх товчоор заана уу.";
      return [
        ...marked,
        { id: ++idRef.current, role: "user", text: userText },
        { id: ++idRef.current, role: "assistant", text: botText, parts: [{ kind: "text", v: botText }, ...(yes ? [] : [{ kind: "ask" } as Part])], source: "rules" },
      ];
    });
    if (yes && storeKey) sessionStorage.setItem(`${storeKey}:asked`, JSON.stringify({ lat: current.lat, lng: current.lng }));
  }

  async function send(text: string, at?: { lat: number; lng: number }) {
    const content = text.trim();
    if (!content || busy || !token) return;
    const userMsg: Msg = { id: ++idRef.current, role: "user", text: content };
    const botId = ++idRef.current;
    const history = [...msgs, userMsg].filter((m) => m.text).slice(-10).map((m) => ({ role: m.role, content: m.text }));
    setMsgs((m) => [...m, userMsg, { id: botId, role: "assistant", text: "", pending: true }]);
    setInput("");
    setBusy(true);
    // Анхны асуултын өмнө байршлыг нэг удаа асууна (татгалзвал хотын төвөөр хайна).
    let where: { lat: number; lng: number } | null = at ?? loc;
    if (!where && !askedRef.current) {
      askedRef.current = true;
      const got = await locate();
      where = got;
    }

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
      else if (e.t === "location_set") setFromChat(e.lat, e.lng, e.label);
      else if (e.t === "location_choices") update((m) => ({ ...m, pending: false, parts: [...(m.parts ?? []), { kind: "choices", items: e.items }] }));
      else if (e.t === "location_ask") update((m) => ({ ...m, pending: false, parts: [...(m.parts ?? []), { kind: "ask" }] }));
    };

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${token}`, "x-requested-with": "chatbot" },
        body: JSON.stringify({ messages: history, location: where ? { lat: where.lat, lng: where.lng } : undefined }),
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

  const started = msgs.some((m) => m.role === "user");
  if (loading || !me) return <Shell><p className="mt-20 text-center text-zinc-400">Ачаалж байна…</p></Shell>;

  return (
    <Shell>
      <div className="flex min-h-[calc(100dvh-12rem)] flex-col">
        <div className="mt-3">
          <LocationChip />
        </div>
        {started && (
          <button
            onClick={() => {
              setMsgs([]);
              setReviewFor(null);
            }}
            disabled={busy}
            className="mx-auto mt-2 rounded-full px-3 py-1 text-xs font-bold text-zinc-500 hover:bg-white/80 hover:text-brand disabled:opacity-40"
          >
            ✨ Шинэ chat
          </button>
        )}

        {!started && (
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
                  ) : part.kind === "places" ? (
                    <ChatPlaces key={i} items={part.items} me={loc} onReview={m.reviewAsk ? setReviewFor : undefined} />
                  ) : part.kind === "confirm" ? (
                    !part.done && (
                      <div key={i} className="flex gap-2 pl-10" data-testid="location-confirm">
                        <button onClick={() => answerConfirm(m.id, true)} className="rounded-full bg-brand-gradient px-4 py-2 text-sm font-bold text-white shadow-sm">
                          Тийм
                        </button>
                        <button onClick={() => answerConfirm(m.id, false)} className="rounded-full bg-white/90 px-4 py-2 text-sm font-bold text-zinc-600 shadow-sm hover:text-brand">
                          Үгүй
                        </button>
                      </div>
                    )
                  ) : part.kind === "choices" ? (
                    <div key={i} className="flex flex-wrap gap-2 pl-10" data-testid="location-choices">
                      {part.items.map((c) => (
                        <button
                          key={c.label}
                          disabled={busy}
                          onClick={() => {
                            setFromChat(c.lat, c.lng, c.label);
                            void send(`📍 ${c.label}`, c);
                          }}
                          className="card px-3 py-2 text-left text-sm font-bold transition hover:-translate-y-0.5 hover:text-brand disabled:opacity-50"
                        >
                          📍 {c.label}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div key={i} className="flex flex-wrap gap-2 pl-10" data-testid="location-ask">
                      <button
                        onClick={() => locate()}
                        className="rounded-full bg-brand-gradient px-3 py-2 text-xs font-bold text-white shadow-sm"
                      >
                        📍 Миний байршил (GPS)
                      </button>
                      <button
                        onClick={() => window.dispatchEvent(new Event(OPEN_PICKER))}
                        className="rounded-full bg-white/90 px-3 py-2 text-xs font-bold text-zinc-600 shadow-sm hover:text-brand"
                      >
                        🗺️ Зураг дээр сонгох
                      </button>
                    </div>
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
        <PlaceCard key={p.id} place={p} from="chat" onReview={onReview ? () => onReview(p) : undefined} />
      ))}
      <button
        onClick={() => setMap((v) => !v)}
        aria-expanded={map}
        className="rounded-xl bg-white/80 px-3 py-2 text-xs font-bold text-brand shadow-sm hover:bg-white"
      >
        {map ? "Зургийг хаах" : "🗺️ Зураг дээр харах"}
      </button>
      {map && <PlaceMap places={items} me={me} height={240} from="chat" />}
    </div>
  );
}
