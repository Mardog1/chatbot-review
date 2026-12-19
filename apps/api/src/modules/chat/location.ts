import { detectCategory } from "../../lexicon/intents.js";
import { parseLocationPhrase, wantsLocationFix } from "../../lexicon/location.js";
import { answerByRules } from "./rules.js";
import type { ChatEvent, Location, ResolveArea, SearchPlaces } from "./types.js";

// Chat-аар байршил тогтоох: "1-р хороололд байна", "байршил буруу байна", сонголтын товч ("📍 ...").
// Таамаглахгүй: олон газар таарвал хэрэглэгчээс асууна.

export const ASK_WHERE =
  "Та одоо хаана байгаагаа бичээрэй (жишээ нь: \"1-р хороололд байна\", \"Хархорин зах орчим\"), эсвэл доорх товчоор байршлаа заана уу.";
const ASK_MARK = "хаана байгаагаа";
export const CHOICE_PREFIX = "📍 ";

type Msg = { role: "user" | "assistant"; content: string };

const inUb = (l: Location) => l.lat >= 47.5 && l.lat <= 48.3 && l.lng >= 106.4 && l.lng <= 107.6;

/** Байршил тогтоосны дараа: өмнө асуусан (ангилалтай) асуултад шинэ байршлаар хариулна. */
async function followUp(question: string | null, location: Location, search: SearchPlaces, emit: (e: ChatEvent) => void) {
  if (question && (await answerByRules(question, location, search, emit))) return;
  emit({ t: "text", v: "Юу хайж байна? Жишээ нь: хоол, кофе, шатахуун, эмийн сан." });
}

function pendingQuestion(history: Msg[]): string | null {
  for (let i = history.length - 2; i >= 0; i--) {
    const m = history[i]!;
    if (m.role === "user" && !m.content.startsWith(CHOICE_PREFIX) && detectCategory(m.content)) return m.content;
  }
  return null;
}

/**
 * Байршилтай холбоотой мессеж бол хариулаад true буцаана.
 * `location` нь клиентийн илгээсэн байршил (сонголтын товч дарсан үед тэр цэг).
 */
export async function handleLocation(
  history: Msg[],
  location: Location,
  deps: { resolveArea: ResolveArea; search: SearchPlaces },
  emit: (e: ChatEvent) => void,
): Promise<boolean> {
  const last = history[history.length - 1]!.content.trim();
  const prevBot = [...history].reverse().find((m) => m.role === "assistant")?.content ?? "";
  const askedWhere = prevBot.includes(ASK_MARK);

  if (wantsLocationFix(last)) {
    emit({ t: "meta", source: "rules", reason: "location_fix" });
    emit({ t: "text", v: `Уучлаарай! ${ASK_WHERE}` });
    emit({ t: "location_ask" });
    return true;
  }

  // Олон сонголтоос товч дарсан: клиент тэр цэгийг location-оор илгээсэн.
  if (last.startsWith(CHOICE_PREFIX)) {
    emit({ t: "meta", source: "rules", reason: "location_choice" });
    emit({ t: "text", v: `👍 ${last.slice(CHOICE_PREFIX.length)} орчмоос хайя.` });
    await followUp(pendingQuestion(history), location, deps.search, emit);
    return true;
  }

  const p = parseLocationPhrase(last);
  if (!p.spans.length) return false;
  // "Номин хаана байна?" бол газар хайж байна, байршлаа хэлээгүй.
  if (p.question && !askedWhere) return false;
  const category0 = detectCategory(last);
  if (!p.marker && !askedWhere && !category0) return false;

  const found = await deps.resolveArea(p.spans);
  if (!found) {
    // Танихгүй текстийг "олдсонгүй газар" гэж үзэх нь зөвхөн газрын нэр шиг харагдвал: "...д байна" хэлбэр,
    // эсвэл бот хаана байгааг асуусны дараах богино, асуулт/хүсэлт/ангилалгүй хариулт. Бусад нь (бараа, ерөнхий асуулт) цааш явна.
    const looksLikePlace = p.locative || (askedWhere && p.tokens.length <= 4 && !p.question && !category0);
    if (looksLikePlace) {
      emit({ t: "meta", source: "rules", reason: "location_unknown" });
      emit({
        t: "text",
        v: `"${p.phrase}" гэсэн газрыг олсонгүй 😕 Ойролцоох хороолол, зах, автобусны буудал эсвэл том дэлгүүрийн нэрээр бичих, эсвэл доорх товчоор байршлаа заана уу.`,
      });
      emit({ t: "location_ask" });
      return true;
    }
    return false;
  }
  // "Машин угаалга", "Эмийн сан" гэх мэт ангиллын үг нь өөрөө газрын нэр байж болно: байршлын тэмдэг
  // ("...д байна", "орчим") байхгүй бол үүнийг байршил биш, газар хайсан гэж үзнэ (INCIDENTS 2026-12-19).
  const rest0 = p.tokens.filter((_, i) => i < found.span.from || i >= found.span.to).join(" ");
  if (!p.marker && category0 && !detectCategory(rest0)) return false;
  if (found.hits[0]?.district) {
    emit({ t: "meta", source: "rules", reason: "location_district" });
    emit({
      t: "text",
      v: `${found.hits[0].label} дүүрэг том тул яг аль хэсэгт хайхаа мэдэхгүй байна. Та хаана байгаагаа нарийн бичнэ үү (хороолол, зах, автобусны буудал, жишээ нь: "13-р хороолол"), эсвэл доорх товчоор заана уу.`,
    });
    emit({ t: "location_ask" });
    return true;
  }
  const hits = found.hits.filter(inUb);
  if (!hits.length) return false;

  if (hits.length > 1) {
    emit({ t: "meta", source: "rules", reason: "location_choices" });
    emit({ t: "text", v: "Хэд хэдэн газар таарлаа. Аль нь вэ?" });
    emit({ t: "location_choices", items: hits });
    return true;
  }

  const hit = hits[0]!;
  emit({ t: "meta", source: "rules", reason: "location_set" });
  emit({ t: "location_set", lat: hit.lat, lng: hit.lng, label: hit.label });
  emit({ t: "text", v: `📍 ${hit.label} орчмоос хайя.` });
  // Ангиллыг газрын нэрээс бусад үгээс тодорхойлно ("Хархорин зах" дахь "зах" дэлгүүр биш).
  const rest = p.tokens.filter((_, i) => i < found.span.from || i >= found.span.to).join(" ");
  const question = detectCategory(rest) ? rest : pendingQuestion(history);
  await followUp(question, { lat: hit.lat, lng: hit.lng }, deps.search, emit);
  return true;
}

/** Байршилгүй хайсан үед нэг удаа санал болгох зөвлөгөө. */
export const TYPE_LOCATION_HINT = "\n\n💡 Хаана байгаагаа бичвэл (жишээ нь \"1-р хороололд байна\") яг тэр орчмоос хайна.";
