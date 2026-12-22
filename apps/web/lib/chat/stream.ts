import type { Lang } from "@/lib/i18n/langs";
import type { Point } from "@/lib/limits";
import type { ChatEvent, Msg, Part } from "./types";

const HISTORY_MESSAGES = 10;
const MAX_HISTORY_CHARS = 1900; // API нэг мессежид 2000 хүртэл тэмдэгт авна
const SHOWN_PLACES = 5;

export class ChatHttpError extends Error {
  constructor(public readonly status: number) {
    super(`chat ${status}`);
  }
}

/** Харуулсан газруудыг түүхэнд товч нэмнэ: Claude дараагийн асуултыг ("тэнд ...") ойлгоно. */
function contentWithPlaces(m: Msg): string {
  const names = (m.parts ?? []).flatMap((p) => (p.kind === "places" ? p.items.map((x) => x.name) : []));
  if (!names.length) return m.text;
  return `${m.text}\n[Харуулсан газрууд: ${names.slice(0, SHOWN_PLACES).join(", ")}]`.slice(0, MAX_HISTORY_CHARS);
}

export const toHistory = (msgs: Msg[]) =>
  msgs
    .filter((m) => m.text)
    .slice(-HISTORY_MESSAGES)
    .map((m) => ({ role: m.role, content: contentWithPlaces(m) }));

/** Асуулт илгээж, ирсэн үйл явдал (NDJSON мөр) бүрт `onEvent`-ийг дуудна. */
export async function streamChat(
  req: {
    token: string;
    messages: ReturnType<typeof toHistory>;
    location: Point | null;
    lang: Lang;
    signal: AbortSignal;
  },
  onEvent: (e: ChatEvent) => void,
): Promise<void> {
  const res = await fetch("/api/chat", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${req.token}`,
      "x-requested-with": "chatbot",
    },
    body: JSON.stringify({
      messages: req.messages,
      lang: req.lang,
      location: req.location ? { lat: req.location.lat, lng: req.location.lng } : undefined,
    }),
    signal: req.signal,
  });
  if (!res.ok || !res.body) throw new ChatHttpError(res.status);

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) return;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? ""; // сүүлийн мөр дутуу ирсэн байж болно
    for (const line of lines) if (line.trim()) onEvent(JSON.parse(line) as ChatEvent);
  }
}

/** Үйл явдлыг ботын мессежид нэмнэ. `where` нь газрын жагсаалт аль байршлаас хайсныг заана. */
export function applyEvent(m: Msg, e: ChatEvent, where: string): Msg {
  const add = (part: Part): Msg => ({ ...m, pending: false, parts: [...(m.parts ?? []), part] });
  switch (e.t) {
    case "meta":
      return { ...m, source: e.source };
    case "text": {
      const parts = m.parts ?? [];
      const last = parts[parts.length - 1];
      const next: Part[] =
        last?.kind === "text"
          ? [...parts.slice(0, -1), { kind: "text", v: last.v + e.v }]
          : [...parts, { kind: "text", v: e.v }];
      const separator = last?.kind === "places" ? "\n" : "";
      return { ...m, pending: false, text: m.text + separator + e.v, parts: next };
    }
    case "review_ask":
      return { ...m, reviewAsk: true };
    case "places":
      return add({ kind: "places", items: e.items, where, at: Date.now() });
    case "location_choices":
      return add({ kind: "choices", items: e.items });
    case "location_ask":
      return add({ kind: "ask" });
    case "emergency":
      return add({ kind: "emergency", number: e.number });
    case "products":
      return add({ kind: "products", items: e.items });
    case "product_review":
      return add({ kind: "product_review", category: e.category });
    default:
      return m; // location_set-ийг дуудагч өөрөө хэрэгжүүлнэ; error, done-д харуулах зүйлгүй
  }
}
