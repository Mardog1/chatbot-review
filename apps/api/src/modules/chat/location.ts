import { detectCategory, mentionsNear, wants24h } from "../../lexicon/intents.js";
import { ABOUT_PLACE_VERBS, parseLocationPhrase, wantsLocationFix } from "../../lexicon/location.js";
import { skeleton } from "../../lexicon/normalize.js";
import { answerByRules } from "./rules.js";
import type { ChatEvent, Location, ResolveArea, SearchPlaces } from "./types.js";

// Chat-аар байршил тогтоох: "1-р хороололд байна", "байршил буруу байна", сонголтын товч ("📍 ...").
// Таамаглахгүй: олон газар таарвал хэрэглэгчээс асууна.

export const ASK_WHERE =
  'Та одоо хаана байгаагаа бичээрэй (жишээ нь: "1-р хороололд байна", "Хархорин зах орчим"), эсвэл доорх товчоор байршлаа заана уу.';
const ASK_MARK = "хаана байгаагаа";
export const CHOICE_PREFIX = "📍 ";

type Msg = { role: "user" | "assistant"; content: string };

const inUb = (l: Location) => l.lat >= 47.5 && l.lat <= 48.3 && l.lng >= 106.4 && l.lng <= 107.6;

/** Байршил тогтоосны дараа: өмнө асуусан (ангилалтай) асуултад шинэ байршлаар хариулна. */
async function followUp(
  question: string | null,
  location: Location,
  search: SearchPlaces,
  emit: (e: ChatEvent) => void,
) {
  if (question && (await answerByRules(question, location, search, emit))) return;
  emit({ t: "text", v: "\n\nЮу хайж байна? Жишээ нь: хоол, кофе, шатахуун, эмийн сан." });
}

/** Яг өмнөх хэрэглэгчийн асуулт ангилалтай бол түүнийг буцаана. Хуучин асуултыг (дунд нь өөр яриа орсон бол) авахгүй. */
function pendingQuestion(history: Msg[]): string | null {
  for (let i = history.length - 2; i >= 0; i--) {
    const m = history[i]!;
    // Сонголтын товч, "байршил буруу" нь асуулт биш: түүнээс өмнөхийг харна.
    if (m.role !== "user" || m.content.startsWith(CHOICE_PREFIX) || wantsLocationFix(m.content)) continue;
    // "Шөнө ажилладаг газар" нь ангилалгүй ч хайлт.
    if (detectCategory(m.content) || wants24h(m.content)) return m.content;
    // "Би Соёмбо орчим байна" гэх мэт байршлын мэдэгдэл нь асуулт биш: түүнээс өмнөхийг харна.
    const lp = parseLocationPhrase(m.content);
    if (lp.marker && !lp.question && !aboutPlace(m.content)) continue;
    return null;
  }
  return null;
}

const aboutPlace = (text: string) => {
  const s = skeleton(text);
  const ws = s.split(" ");
  return ABOUT_PLACE_VERBS.some((k) => (k.includes(" ") ? s.includes(k) : ws.some((w) => w.startsWith(k))));
};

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
  // "Соёмбод гарч байгаа юу" бол тэр газрын тухай асуулт (chat-ын үргэлжлэл), байршил биш.
  if (aboutPlace(last)) return false;
  // "24 цагийн эмийн сан": "24 цаг" нэртэй дэлгүүр байдаг ч энэ нь цагийн шүүлт, байршил биш.
  if (wants24h(last) && !p.marker) return false;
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
  // "Ойр хавьд байгаа зоогийн газрууд": "байгаа" нь газрын тухай, ангилал зөвхөн олдсон нэрийн дотор бол хайлт.
  if (category0 && !detectCategory(rest0) && mentionsNear(last)) return false;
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
export const TYPE_LOCATION_HINT =
  '\n\n💡 Хаана байгаагаа бичвэл (жишээ нь "1-р хороололд байна") яг тэр орчмоос хайна.';
