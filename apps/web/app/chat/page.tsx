"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { SendIcon, SparkIcon } from "@/components/icons";
import { LocationChip, OPEN_PICKER } from "@/components/location-chip";
import { PlaceCard } from "@/components/place-card";
import { ProductCard } from "@/components/product-card";
import { PlaceMap } from "@/components/place-map";
import { ReviewSheet } from "@/components/review-sheet";
import { ChatHistoryDrawer, ChatSidebar } from "@/components/chat-history";
import { chatTitle, loadArchive, pushArchive, saveArchive, type ArchivedChat } from "@/lib/chat-archive";
import { Shell } from "@/components/shell";
import { useAuth } from "@/lib/auth";
import { CHAT_TTL_MS, distanceM, MOVED_M, RECONFIRM_MS } from "@/lib/limits";
import { useLocation, type Loc } from "@/lib/location";
import { chipText, completeChips, defaultChips, followUpChips, placeholder } from "@/lib/suggest";
import type { ProductCategory } from "@/lib/categories";
import type { Place, Product } from "@/lib/types";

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
  | { kind: "places"; items: Place[]; where?: string; at?: number }
  | { kind: "choices"; items: Choice[] }
  | { kind: "ask" }
  | { kind: "products"; items: Product[] }
  | { kind: "product_review"; category?: ProductCategory | null }
  | { kind: "confirm"; label: string; done?: boolean };

type ChatEvent =
  | { t: "meta"; source: string; reason?: string }
  | { t: "text"; v: string }
  | { t: "places"; items: Place[] }
  | { t: "review_ask" }
  | { t: "location_set"; lat: number; lng: number; label: string }
  | { t: "location_choices"; items: Choice[] }
  | { t: "location_ask" }
  | { t: "products"; items: Product[] }
  | { t: "product_review"; category?: ProductCategory | null }
  | { t: "error"; code: string }
  | { t: "done" };


export default function ChatPage() {
  const { me, token, loading } = useAuth();
  const router = useRouter();
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  // Дээш гүйлгэж уншиж байхад "доош очих" товч харагдана.
  const [awayFromBottom, setAwayFromBottom] = useState(false);
  useEffect(() => {
    const onScroll = () => {
      const el = document.scrollingElement;
      if (el) setAwayFromBottom(el.scrollHeight - el.scrollTop - el.clientHeight > 240);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);
  const { loc: current, locate, setFromChat, ready, outside, freshen, peekGps, touch } = useLocation();
  const loc = current.source === "default" ? null : current;
  const askedRef = useRef(false);
  const [reviewFor, setReviewFor] = useState<Place | null>(null);
  // Бараанд review: бүртгэлтэй бараа эсвэл шинээр (нэрийг нь бичнэ).
  const [productReview, setProductReview] = useState<{ product?: Product; category?: ProductCategory | null } | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const idRef = useRef(0);
  // Жишээнүүд 6 секунд тутам солигдоно (талбарт бичиж байх эсвэл "хөдөлгөөн багасгах" тохиргоотой үед зогсоно).
  const [tick, setTick] = useState(0);
  const [focused, setFocused] = useState(false);
  useEffect(() => {
    if (focused || input || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setTick((n) => n + 1), 6000);
    return () => clearInterval(t);
  }, [focused, input]);
  // Chat-ын түүх: серверт хадгалахгүй (0007), зөвхөн энэ browser-ийн localStorage-д, сүүлийн мессежээс хойш 24 цаг (CHAT_TTL_MS).
  // Газрын хуудас руу ороод буцах, tab хаагаад нээхэд үлдэнэ; logout, "Шинэ chat", хугацаа дуусахад устана.
  const storeKey = me ? `chat:${me.id}` : null;
  // Сүүлд хадгалсан chat-ын тэмдэг (тоо + сүүлийн мессежийн id): 40-ийн хязгаарт хүрсэн ч, солилтод ч зөв бичнэ.
  const lastCount = useRef("");
  const sig = (list: Msg[]) => `${list.length}:${list[list.length - 1]?.id ?? 0}`;
  const [restored, setRestored] = useState(false);
  // Өмнөх (хадгалсан) chat-ууд ба "Шинэ chat" асуулт.
  const [archive, setArchive] = useState<ArchivedChat<Msg>[]>([]);
  const [histOpen, setHistOpen] = useState(false);
  const [askNew, setAskNew] = useState(false);
  useEffect(() => {
    if (storeKey) setArchive(loadArchive<Msg>(storeKey));
  }, [storeKey]);
  const doneMsgs = (all: Msg[]) => all.filter((m) => !m.pending).slice(-40);
  // Идэвхтэй chat-ын сүүлийн мессежийн цаг: 24 цагийг хадгалсан үеэс биш, сүүлийн мессежээс тоолно.
  const activeSavedAt = () => {
    try {
      return (JSON.parse(localStorage.getItem(storeKey ?? "") ?? "null") as { savedAt: number } | null)?.savedAt ?? Date.now();
    } catch {
      return Date.now();
    }
  };
  // Идэвхтэй chat-ыг шууд бичнэ (мессежийн тоо ижил үед доорх effect бичдэггүй тул солилтод хэрэгтэй).
  const writeActive = (list: Msg[], savedAt: number) => {
    if (!storeKey) return;
    try {
      if (list.length) localStorage.setItem(storeKey, JSON.stringify({ savedAt, msgs: list }));
      else localStorage.removeItem(storeKey);
    } catch {}
    lastCount.current = sig(list);
  };
  const startNew = (keep: boolean) => {
    if (storeKey && keep) setArchive(pushArchive(storeKey, doneMsgs(msgs), activeSavedAt()));
    writeActive([], Date.now());
    setMsgs([]);
    setReviewFor(null);
    setAskNew(false);
  };
  const openArchived = (id: string) => {
    if (!storeKey) return;
    const target = archive.find((c) => c.id === id);
    if (!target) return;
    // Одоогийн chat алга болохгүй: хадгалсан жагсаалт руу шилжиж, сонгосон нь идэвхтэй болно.
    const rest = archive.filter((c) => c.id !== id);
    saveArchive(storeKey, rest);
    const next = pushArchive(storeKey, doneMsgs(msgs), activeSavedAt());
    setArchive(next);
    writeActive(target.msgs, target.savedAt);
    idRef.current = Math.max(idRef.current, ...target.msgs.map((m) => m.id));
    setMsgs(target.msgs);
    setReviewFor(null);
    setHistOpen(false);
  };
  const deleteArchived = (id: string) => {
    if (!storeKey) return;
    const rest = archive.filter((c) => c.id !== id);
    saveArchive(storeKey, rest);
    setArchive(rest);
  };

  useEffect(() => {
    if (!loading && !me) router.replace("/login?next=/chat");
  }, [loading, me, router]);

  useEffect(() => {
    if (!storeKey) return;
    try {
      const saved = JSON.parse(localStorage.getItem(storeKey) ?? "null") as { savedAt: number; msgs: Msg[] } | null;
      if (saved && Date.now() - saved.savedAt > CHAT_TTL_MS) {
        localStorage.removeItem(storeKey);
        localStorage.removeItem(`${storeKey}:asked`);
      } else if (saved?.msgs?.length) {
        setMsgs(saved.msgs);
        idRef.current = Math.max(...saved.msgs.map((m) => m.id));
        // 24 цагийг сүүлийн мессежээс тоолно: сэргээх нь "шинэ мессеж" биш.
        lastCount.current = sig(saved.msgs.filter((m) => !m.pending).slice(-40));
      }
    } catch {}
    setRestored(true);
  }, [storeKey]);
  useEffect(() => {
    if (!storeKey || !restored) return;
    try {
      const done = msgs.filter((m) => !m.pending).slice(-40);
      if (!done.length) {
        localStorage.removeItem(storeKey);
      } else if (sig(done) !== lastCount.current) {
        localStorage.setItem(storeKey, JSON.stringify({ savedAt: Date.now(), msgs: done }));
      }
      lastCount.current = sig(done);
    } catch {}
  }, [msgs, storeKey, restored]);

  // Хуудас нээлттэй байхад ч 24 цаг өнгөрвөл цэвэрлэнэ.
  useEffect(() => {
    if (!storeKey) return;
    const t = setInterval(() => {
      try {
        const saved = JSON.parse(localStorage.getItem(storeKey) ?? "null") as { savedAt: number } | null;
        if (saved && Date.now() - saved.savedAt > CHAT_TTL_MS) {
          localStorage.removeItem(storeKey);
          localStorage.removeItem(`${storeKey}:asked`);
          setMsgs([]);
        }
      } catch {}
    }, 60_000);
    return () => clearInterval(t);
  }, [storeKey]);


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
      asked = JSON.parse(localStorage.getItem(askedKey) ?? "null");
    } catch {}
    const say = (text: string, extra: Part[] = []) => {
      setMsgs((m) => (m.length ? m : [{ id: ++idRef.current, role: "assistant", text, parts: [{ kind: "text", v: text }, ...extra], source: "rules" }]));
    };
    if (current.source === "default") {
      if (asked && asked.lat === 0) return;
      localStorage.setItem(askedKey, JSON.stringify({ lat: 0, lng: 0 }));
      say(`Таны байршил унтраалттай байна. Та хаана байгаагаа chat-аар бичнэ үү (жишээ нь: "1-р хороололд байна").`, [{ kind: "ask" }]);
      return;
    }
    // GPS
    if (asked && asked.lat !== 0 && Math.hypot((asked.lat - current.lat) * 111, (asked.lng - current.lng) * 75) < 1) return;
    if (outside) {
      say("Та Улаанбаатараас гадна байгаа бололтой. Одоогоор зөвхөн Улаанбаатарын газрууд байгаа. Хотын аль хэсэгт хайхаа бичнэ үү (жишээ нь: \"Хархорин зах орчим\"), хаана байгаагаа мэдвэл тэр орчмоос хайна.", [{ kind: "ask" }]);
      localStorage.setItem(askedKey, JSON.stringify({ lat: current.lat, lng: current.lng }));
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
    if (yes && storeKey) {
      if (current.source === "gps") localStorage.setItem(`${storeKey}:asked`, JSON.stringify({ lat: current.lat, lng: current.lng }));
      else touch();
    }
  }

  // Хөдөлж буй хэрэглэгч: ярианы дундуур байршил хуучирсан эсэхийг шалгана (tab руу буцах, минут тутам).
  // GPS 1 км+ хөдөлсөн → "Байршил өөрчлөгдсөн бололтой, та X орчим байна уу?"; бичсэн/сонгосон байршил 2 цаг+ → дахин лавлана;
  // бичсэн/сонгосон байршлаас GPS 1 км+ хол → аль байршлаас хайхыг асууна. Таамаглаж солихгүй.
  const checkingRef = useRef(false);
  const busyRef = useRef(false);
  busyRef.current = busy;
  useEffect(() => {
    if (!storeKey || !restored || !ready) return;
    const openQuestion = (all: Msg[]) => all.some((m) => m.parts?.some((p) => (p.kind === "confirm" && !p.done) || p.kind === "choices") && m === all[all.length - 1]);
    const push = (text: string, extra: Part[]) =>
      setMsgs((all) => (!all.length || openQuestion(all) || busyRef.current || all.some((m) => m.pending) ? all : [...all, { id: ++idRef.current, role: "assistant", text, parts: [{ kind: "text", v: text }, ...extra], source: "rules" }]));
    const areaName = async (p: { lat: number; lng: number }) => {
      const d = (await fetch(`/api/places/where?lat=${p.lat}&lng=${p.lng}`).then((r) => (r.ok ? r.json() : null)).catch(() => null)) as { area: { name: string } | null } | null;
      return d?.area?.name ?? null;
    };
    const check = async () => {
      if (checkingRef.current || busyRef.current) return;
      checkingRef.current = true;
      try {
        const l: Loc = current;
        if (l.source === "gps") {
          const asked = JSON.parse(localStorage.getItem(`${storeKey}:asked`) ?? "null") as { lat: number; lng: number } | null;
          if (asked && asked.lat !== 0 && distanceM(asked, l) > MOVED_M) {
            const name = await areaName(l);
            localStorage.setItem(`${storeKey}:asked`, JSON.stringify({ lat: l.lat, lng: l.lng }));
            push(name ? `Байршил өөрчлөгдсөн бололтой. Та одоо ${name} орчим байна уу?` : "Байршил өөрчлөгдсөн бололтой. Шинэ байршлаас хайх уу?", [{ kind: "confirm", label: name ?? "шинэ байршил" }]);
          }
          return;
        }
        if (l.source !== "manual" && l.source !== "chat") return;
        const label = l.label ?? "сонгосон байршил";
        const gps = await peekGps();
        const offeredKey = `${storeKey}:offered`;
        // Саяхан (10 мин дотор) бичсэн/сонгосон бол хэрэглэгч санаатай сольсон: GPS-ээр дахин асуухгүй.
        if (gps && Date.now() - (l.at ?? 0) > 10 * 60_000 && distanceM(gps, l) > MOVED_M && sessionStorage.getItem(offeredKey) !== `${l.lat},${l.lng}`) {
          sessionStorage.setItem(offeredKey, `${l.lat},${l.lng}`);
          const name = (await areaName(gps)) ?? "GPS-ийн байршил";
          push(`GPS-ээр та ${label}-аас хол байгаа бололтой. Аль байршлаас хайх вэ?`, [
            { kind: "choices", items: [{ label: name, ...gps }, { label, lat: l.lat, lng: l.lng }] },
          ]);
          return;
        }
        if (Date.now() - (l.at ?? 0) > RECONFIRM_MS) {
          touch(); // дахин дахин асуухгүйн тулд
          push(`Та одоо ч ${label} орчим байна уу?`, [{ kind: "confirm", label }]);
        }
      } catch {
      } finally {
        checkingRef.current = false;
      }
    };
    if (msgs.length) void check();
    const onVis = () => {
      if (document.visibilityState === "visible") void check();
    };
    document.addEventListener("visibilitychange", onVis);
    const t = setInterval(check, 60_000);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      clearInterval(t);
    };
    // msgs.length > 0 болох үед нэг удаа шалгана; мессеж бүрт биш.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storeKey, restored, ready, msgs.length > 0, current.source, current.lat, current.lng, current.at]);

  async function send(text: string, at?: { lat: number; lng: number }) {
    const content = text.trim();
    if (!content || busy || !token) return;
    const userMsg: Msg = { id: ++idRef.current, role: "user", text: content };
    const botId = ++idRef.current;
    // Дүрмээр харуулсан газруудыг түүхэнд товч нэмнэ: Claude дараагийн асуултыг ("тэнд ...") ойлгоно.
    const withShown = (m: Msg) => {
      const names = (m.parts ?? []).flatMap((p) => (p.kind === "places" ? p.items.map((x) => x.name) : []));
      return names.length ? `${m.text}\n[Харуулсан газрууд: ${names.slice(0, 5).join(", ")}]`.slice(0, 1900) : m.text;
    };
    const history = [...msgs, userMsg].filter((m) => m.text).slice(-10).map((m) => ({ role: m.role, content: withShown(m) }));
    setMsgs((m) => [...m, userMsg, { id: botId, role: "assistant", text: "", pending: true }]);
    setInput("");
    setBusy(true);
    // Анхны асуултын өмнө байршлыг нэг удаа асууна (татгалзвал хотын төвөөр хайна).
    // GPS 5 минутаас хуучин бол шинэчилнэ (хөдөлж яваа хэрэглэгч).
    const fresh = at ? null : await freshen();
    const freshLoc = fresh && fresh.source !== "default" ? fresh : null;
    let where: { lat: number; lng: number } | null = at ?? freshLoc ?? loc;
    let whereLabel =
      at && "label" in at ? String((at as { label: string }).label) : freshLoc?.source === "chat" ? (freshLoc.label ?? "бичсэн газар") : freshLoc?.source === "manual" ? "зураг дээр сонгосон цэг" : freshLoc ? "таны байршил" : "хотын төв";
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
      else if (e.t === "places")
        update((m) => ({ ...m, pending: false, parts: [...(m.parts ?? []), { kind: "places", items: e.items, where: whereLabel, at: Date.now() }] }));
      else if (e.t === "review_ask") update((m) => ({ ...m, reviewAsk: true }));
      else if (e.t === "location_set") {
        setFromChat(e.lat, e.lng, e.label);
        whereLabel = e.label;
      }
      else if (e.t === "location_choices") update((m) => ({ ...m, pending: false, parts: [...(m.parts ?? []), { kind: "choices", items: e.items }] }));
      else if (e.t === "location_ask") update((m) => ({ ...m, pending: false, parts: [...(m.parts ?? []), { kind: "ask" }] }));
      else if (e.t === "products") update((m) => ({ ...m, pending: false, parts: [...(m.parts ?? []), { kind: "products", items: e.items }] }));
      else if (e.t === "product_review")
        update((m) => ({ ...m, pending: false, parts: [...(m.parts ?? []), { kind: "product_review", category: e.category }] }));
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
  const lastUser = [...msgs].reverse().find((m) => m.role === "user" && !m.text.startsWith("📍") && m.text !== "Тийм" && m.text !== "Үгүй");
  // Бичиж байвал таарах санал, ярилцаж эхэлсэн бол дараагийн алхам, эс бөгөөс (hero-д) цагт тохирсон жишээ.
  const chips = input.trim() ? completeChips(input) : started ? followUpChips(lastUser?.text ?? null, tick) : [];
  // Хуудсыг хамгийн доош гүйлгэнэ: chat-ын талбар (sticky) мессеж дээр давхцахгүй, сүүлийн хариу түүний дээр харагдана.
  // endRef.scrollIntoView нь сүүлийн мессежийг дэлгэцийн ёроолд, талбарын ард тавьдаг байсан (INCIDENTS 2026-12-19).
  useEffect(() => {
    const el = document.scrollingElement;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [msgs, busy, chips.length]);
  // Компьютерийн баруун самбарт сүүлд санал болгосон газрууд зураг дээр.
  const lastPlaces = [...msgs].reverse().flatMap((m) => m.parts ?? []).find((p): p is Extract<Part, { kind: "places" }> => p.kind === "places")?.items ?? [];
  if (loading || !me) return <Shell><p className="mt-20 text-center text-zinc-400">Ачаалж байна…</p></Shell>;

  return (
    <Shell
      sidebar={<ChatSidebar list={archive} onOpen={openArchived} onDelete={deleteArchived} onNew={() => setAskNew(true)} canNew={started && !busy} />}
      aside={<ChatAside places={lastPlaces} me={loc} />}
    >
      <div className="flex min-h-[calc(100dvh-12rem)] flex-col xl:min-h-dvh">
        {/* Chat-ын толгой: гарчиг ба "Өмнөх chat", "Шинэ chat" товч үргэлж харагдана (гүйлгэсэн ч). */}
        <div data-testid="chat-header" className="sticky top-[65px] z-10 -mx-4 flex items-center gap-2 border-b border-zinc-200 bg-white/95 px-4 py-2 backdrop-blur xl:top-0 xl:-mx-[var(--chat-pad)] xl:px-[var(--chat-pad)] xl:py-3">
          <div className="min-w-0 flex-1">
            <p className="truncate font-display text-sm font-extrabold xl:text-base">{started ? chatTitle(msgs) : "Шинэ chat"}</p>
            <p className="truncate text-[11px] text-zinc-500 xl:text-xs">Ойрхон бот<span className="hidden sm:inline"> · бусдын review-д тулгуурлана</span></p>
          </div>
          <button
            type="button"
            data-testid="chat-history-open"
            onClick={() => setHistOpen(true)}
            disabled={busy}
            aria-label="Өмнөх chat"
            className="flex h-10 items-center gap-1 rounded-full bg-white/80 px-3 text-xs font-bold text-zinc-600 shadow-sm transition hover:text-brand disabled:opacity-40 xl:hidden"
          >
            🕘<span>{archive.length}</span>
          </button>
          <button
            type="button"
            data-testid="new-chat"
            onClick={() => setAskNew(true)}
            disabled={busy || !started}
            className="flex h-10 items-center gap-1 rounded-full bg-ink px-3.5 text-xs font-bold text-white shadow-sm transition hover:bg-brand disabled:opacity-40 xl:hidden"
          >
            + Шинэ chat
          </button>
        </div>
        <div className="mt-3">
          <LocationChip />
        </div>
        <ChatHistoryDrawer list={archive} open={histOpen} onClose={() => setHistOpen(false)} onOpen={openArchived} onDelete={deleteArchived} />
        {askNew && (
          <div className="fixed inset-0 z-[70] grid place-items-center p-4" role="dialog" aria-modal="true" aria-labelledby="new-chat-title">
            <button type="button" aria-label="Болих" onClick={() => setAskNew(false)} className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
            <div data-testid="new-chat-dialog" className="card relative w-full max-w-sm p-5 shadow-2xl">
              <h2 id="new-chat-title" className="text-lg font-extrabold">Шинэ chat эхлүүлэх</h2>
              <p className="mt-1 text-sm text-zinc-500">Одоогийн chat-ыг устгах уу, эсвэл "Өмнөх chat" хэсэгт хадгалах уу? Хадгалсан chat зөвхөн энэ төхөөрөмжид 24 цаг үлдэнэ.</p>
              <div className="mt-4 grid gap-2">
                <button type="button" data-testid="new-chat-keep" onClick={() => startNew(true)} className="rounded-2xl bg-brand-gradient px-4 py-2.5 text-sm font-bold text-white shadow-md shadow-teal-700/20">
                  Хадгалаад шинээр эхлэх
                </button>
                <button type="button" data-testid="new-chat-delete" onClick={() => startNew(false)} className="rounded-2xl bg-red-50 px-4 py-2.5 text-sm font-bold text-red-600">
                  Устгаад шинээр эхлэх
                </button>
                <button type="button" onClick={() => setAskNew(false)} className="rounded-2xl px-4 py-2 text-sm font-bold text-zinc-500 hover:text-brand">
                  Болих
                </button>
              </div>
            </div>
          </div>
        )}

        {!started && (
          <div className="animate-fade-up mt-10 text-center">
            <span className="mx-auto grid size-16 place-items-center rounded-3xl bg-brand-gradient text-white shadow-xl shadow-teal-700/30">
              <SparkIcon width={30} height={30} />
            </span>
            <h1 className="mt-4 text-2xl font-extrabold">Юу хайж байна?</h1>
            <p className="mt-1 text-sm text-zinc-500">Ойрхон газрыг бусдын review-д тулгуурлан санал болгоно.</p>
            <div className="mt-6 flex flex-wrap justify-center gap-2">
              {(input.trim() ? [] : defaultChips(tick)).map((s) => (
                <button key={s} data-testid="suggestion" onClick={() => send(chipText(s))} className="card px-4 py-2.5 text-sm font-bold transition hover:-translate-y-0.5 hover:text-brand">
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
                    <ChatPlaces key={i} items={part.items} me={loc} where={part.where} at={part.at} onReview={m.reviewAsk ? setReviewFor : undefined} />
                  ) : part.kind === "products" ? (
                    <div key={i} className="space-y-2 pl-10">
                      {part.items.map((p) => (
                        <ProductCard key={p.id} product={p} from="chat" onReview={() => setProductReview({ product: p })} />
                      ))}
                    </div>
                  ) : part.kind === "product_review" ? (
                    <div key={i} className="pl-10">
                      <button
                        onClick={() => setProductReview({ category: part.category })}
                        className="rounded-full bg-amber-400 px-4 py-2 text-sm font-bold text-[#1f1300] shadow-sm transition hover:brightness-105"
                      >
                        ⭐ Бараанд review үлдээх
                      </button>
                    </div>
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

        <div className="sticky bottom-24 mt-4 xl:bottom-4">
        {awayFromBottom && (
          <button
            type="button"
            data-testid="scroll-bottom"
            aria-label="Хамгийн доош очих"
            onClick={() => {
              const el = document.scrollingElement;
              if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
            }}
            className="animate-pop absolute -top-14 right-1 grid size-11 place-items-center rounded-full bg-white text-xl text-brand shadow-lg shadow-teal-900/20 ring-1 ring-zinc-200 transition hover:scale-105"
          >
            ↓
          </button>
        )}
        {chips.length > 0 && !busy && (
          <div data-testid="chat-suggestions" className="no-scrollbar -mx-1 mb-2 flex gap-2 overflow-x-auto rounded-2xl bg-white/95 px-1 py-1 shadow-sm">
            {chips.map((c) => (
              <button
                key={c}
                type="button"
                data-testid="suggestion"
                onClick={() => send(chipText(c))}
                className="shrink-0 rounded-full border border-zinc-200 bg-white px-3 py-2 text-xs font-bold text-zinc-700 transition hover:text-brand"
              >
                {c}
              </button>
            ))}
          </div>
        )}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            send(input);
          }}
          className="flex items-center gap-2 rounded-3xl border border-zinc-200 bg-white p-1.5 shadow-lg shadow-teal-900/10"
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            maxLength={500}
            placeholder={placeholder(tick)}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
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
      </div>

      {productReview && (
        <ReviewSheet
          product={productReview.product}
          newProduct={productReview.product ? undefined : { category: productReview.category }}
          onClose={() => setProductReview(null)}
          onDone={() => setToast("Review нийтлэгдлээ. Баярлалаа! 🙌")}
        />
      )}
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

function ChatPlaces({
  items,
  me,
  where,
  at,
  onReview,
}: {
  items: Place[];
  me: { lat: number; lng: number } | null;
  where?: string;
  at?: number;
  onReview?: (p: Place) => void;
}) {
  const [map, setMap] = useState(false);
  return (
    <div className="space-y-2 pl-10">
      {where && at && (
        <p data-testid="places-stamp" className="text-[11px] font-semibold text-zinc-500">
          📍 {where === "таны байршил" ? "Таны байршлаас" : where === "хотын төв" ? "Хотын төвөөс" : `${where} орчмоос`} · {new Date(at).toLocaleTimeString("mn-MN", { hour: "2-digit", minute: "2-digit", hour12: false })}
        </p>
      )}
      {items.map((p) => (
        <PlaceCard key={p.id} place={p} from="chat" onReview={onReview ? () => onReview(p) : undefined} />
      ))}
      <button
        onClick={() => setMap((v) => !v)}
        aria-expanded={map}
        className="rounded-xl bg-white/80 px-3 py-2 text-xs font-bold text-brand shadow-sm hover:bg-white xl:hidden"
      >
        {map ? "Зургийг хаах" : "🗺️ Зураг дээр харах"}
      </button>
      {/* Компьютерт баруун самбарт зураг байнга байгаа тул энд давхардуулахгүй. */}
      {map && <div className="xl:hidden"><PlaceMap places={items} me={me} height={240} from="chat" /></div>}
    </div>
  );
}

/** Компьютер (xl+): баруун самбар — сүүлд санал болгосон газрууд зураг дээр (дизайны дагуу). */
function ChatAside({ places, me }: { places: Place[]; me: { lat: number; lng: number } | null }) {
  return (
    <div data-testid="chat-aside" className="flex flex-col gap-3 p-5">
      <h2 className="font-display text-base font-extrabold">Газрын зураг</h2>
      {places.length ? (
        <>
          <PlaceMap places={places} me={me} height={320} from="chat" />
          <ul className="space-y-1.5">
            {places.slice(0, 5).map((p) => (
              <li key={p.id} className="truncate text-sm"><Link href={`/places/${p.id}?from=chat`} className="text-zinc-700 hover:text-brand">📍 {p.name}</Link></li>
            ))}
          </ul>
        </>
      ) : (
        <p className="rounded-2xl bg-zinc-100 p-4 text-sm leading-relaxed text-zinc-600">Chat-аар санал болгосон газрууд энд зураг дээр харагдана.</p>
      )}
      <p className="text-xs text-zinc-500">© OpenStreetMap contributors, © Overture Maps Foundation</p>
    </div>
  );
}
