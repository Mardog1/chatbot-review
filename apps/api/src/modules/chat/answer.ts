import { isInUb, UB_CENTER } from "../../geo.js";
import { asksWhere, CHAT_MESSAGES, type ChatMessages, hasLocationHint } from "../../i18n/chat/index.js";
import { type Lang, replyLang } from "../../i18n/lang.js";
import { emergencyKind } from "../../lexicon/emergency.js";
import { readForeign } from "../../lexicon/foreign.js";
import { categoryHits, refersToContext } from "../../lexicon/intents.js";
import { words } from "../../lexicon/normalize.js";
import type { OnInterest } from "../users/types.js";
import type { Assistant } from "./assistant.js";
import { answerEmergency } from "./emergency.js";
import { gate, MAX_MESSAGE_CHARS } from "./gate.js";
import type { ChatLimits } from "./limits.js";
import { CHOICE_PREFIX, handleLocation } from "./location.js";
import { answerProductByRules, detectProductIntent } from "./products.js";
import { answerByRules } from "./rules.js";
import type { Triage } from "./triage.js";
import type { ChatEvent, ChatMessage, Location, ResolveArea, SearchPlaces, SearchProducts } from "./types.js";

/** Үүнээс урт асуултыг дүрмээр биш Claude-ээр хариулна (Claude байвал). */
const SHORT_QUESTION_WORDS = 8;
const LLM_HISTORY = 10;

export interface AnswerDeps {
  search: SearchPlaces;
  resolveArea: ResolveArea;
  searchProducts: SearchProducts;
  /** null: Claude түлхүүргүй, зөвхөн Gate + дүрмээр хариулна. */
  assistant: Assistant | null;
  /** false: Claude-г түр унтраасан (тохиргоо CHAT_LLM_ENABLED), түлхүүргүй адил ажиллана. Байхгүй бол true. */
  llmEnabled?: () => boolean;
  /** Яаралтай тусламжийн AI давхар шалгалт (Claude түлхүүр байвал). */
  triage: Triage | null;
  limits: ChatLimits;
  /** Асуултаас таньсан ангиллыг (текстгүй) хэрэглэгчийн сонирхлын дохио болгоно. */
  onInterest: OnInterest;
}

export interface Question {
  accountId: string;
  /** Сүүлийнх нь хэрэглэгчийн мессеж. */
  messages: ChatMessage[];
  /** Клиентийн илгээсэн байршил; мэдэгдэхгүй бол null. */
  location: Location | null;
  /** Хэрэглэгчийн сонгосон хэл. Солонгос, япон, хятадаар бичвэл тэр хэлээр хариулна (`replyLang`). */
  lang: Lang;
  /** Хэрэглэгч хариу дуусахаас өмнө гарсан үед дохио өгнө. */
  signal?: AbortSignal;
}

/** Асуултыг дүрмүүдэд зориулж уншсан хэлбэр: гадаад хэл бол монгол skeleton үгс рүү буулгасан. */
interface Reading {
  lang: Lang;
  msg: ChatMessages;
  /** Сүүлийн мессеж (дүрмийн хэлбэр). */
  text: string;
  /** Бүх түүх, хэрэглэгчийн мессежүүд нь дүрмийн хэлбэрээр. */
  history: ChatMessage[];
  /** Дүрмээр хариулж болохоор богино эсэх. */
  short: boolean;
}

function read(q: Question): Reading {
  const raw = q.messages[q.messages.length - 1]!.content;
  const lang = replyLang(raw, q.lang);
  let short = words(raw).length <= SHORT_QUESTION_WORDS;
  let askedWhere = false;
  const history = q.messages.map((m, i): ChatMessage => {
    if (m.role === "assistant") {
      askedWhere = asksWhere(m.content);
      return m;
    }
    // Мессеж бүрийг бичсэн хэлээр нь уншина: ярианы дундуур хэл солигдож болно. "📍 нэр" товчийг хөндөхгүй.
    const own = replyLang(m.content, q.lang);
    if (own === "mn" || m.content.startsWith(CHOICE_PREFIX)) return m;
    const foreign = readForeign(m.content, own, askedWhere);
    if (i === q.messages.length - 1) short = foreign.short;
    return { role: "user", content: foreign.canonical };
  });
  return { lang, msg: CHAT_MESSAGES[lang], text: history[history.length - 1]!.content, history, short };
}

/**
 * Нэг асуултад хариулна. Дараалал: Gate → яаралтай → бараа → байршил → газрын дүрэм → Claude.
 * Эхэнд байгаа нь хямд (token-гүй), тодорхой; дараагийнх руу зөвхөн хариулж чадаагүй үед л шилжинэ.
 */
export async function answerQuestion(all: AnswerDeps, q: Question, emit: (e: ChatEvent) => void): Promise<void> {
  const deps = (all.llmEnabled?.() ?? true) ? all : { ...all, assistant: null };
  const raw = q.messages[q.messages.length - 1]!.content;
  const r = read(q);
  const { msg, text } = r;
  // Газрын өгөгдөл зөвхөн Улаанбаатарт. Хотоос гадуурх байршилд хотын төвөөр хайж, хэлнэ.
  const outside = q.location !== null && !isInUb(q.location);
  const location = q.location && !outside ? q.location : UB_CENTER;

  const gated = gate(raw, text, msg.gate);
  const tooLong = gated.kind === "reply" && gated.reason === "too_long";
  // Яаралтай эсэх: эхлээд үгийн жагсаалт, таараагүй бол AI давхар шалгалт (эзэмшигч 2026-12-21).
  const urgent = tooLong ? null : (emergencyKind(raw) ?? (await deps.triage?.(raw)) ?? null);
  if (urgent) return answerEmergency(urgent, location, deps.search, msg.emergency, emit);
  // "103" гэх мэт богино яаралтай мессежийг Gate (жижиг яриа, утгагүй текст) хаахгүйн тулд үүний дараа.
  if (gated.kind === "reply") {
    emit({ t: "meta", source: "gate", reason: gated.reason });
    emit({ t: "text", v: gated.text });
    return;
  }

  const product = detectProductIntent(text);
  // Зөвхөн ангиллын нэр дамжина; chat-ын текст хадгалагдахгүй (decision 0007, 0017).
  const categories = categoryHits(text);
  const topics = product ? [`product:${product.category}`] : [...categories];
  if (topics.length) deps.onInterest(q.accountId, topics, "chat");

  if (product) {
    // Байршил, газрын дүрмийг алгасна ("гоо сайхны бараа" ≠ гоо сайхны дэлгүүр).
    const rulesDeps = { searchProducts: deps.searchProducts, llm: deps.assistant !== null };
    if (await answerProductByRules(product, rulesDeps, msg, emit)) return;
  } else {
    // "1-р хороололд байна", "байршил буруу" гэх мэт: дүрмээр, token-гүй.
    if (await handleLocation(r.history, location, deps, msg, emit)) return;
    if (outside) {
      emit({ t: "text", v: msg.places.outsideCity });
    }
    if (rulesFit(deps, r, categories) && (await answerPlaceByRules(deps, q, r, location, emit))) return;
  }

  const answered = await answerByClaude(deps, q, r, location, emit);
  if (answered && product) emit({ t: "product_review", category: product.category });
}

/** Газрын дүрэм энэ асуултад тохирох эсэх. Claude байхгүй бол үргэлж дүрмээр оролдоно. */
function rulesFit(deps: AnswerDeps, r: Reading, categories: Set<string>): boolean {
  if (!deps.assistant) return true;
  // "тэр кино юуны тухай вэ": өмнөх ярианы үргэлжлэл, газрын жагсаалт биш.
  if (r.history.length > 1 && refersToContext(r.text)) return false;
  // Хоёр өөр ангиллын үгтэй асуулт ("gym-ийн supplement зардаг газар") олон утгатай.
  if (categories.size > 1) return false;
  return r.short;
}

async function answerPlaceByRules(
  deps: AnswerDeps,
  q: Question,
  r: Reading,
  location: Location,
  emit: (e: ChatEvent) => void,
): Promise<boolean> {
  let announced = false;
  const handled = await answerByRules(r.text, location, deps.search, r.msg, (e) => {
    if (!announced) emit({ t: "meta", source: "rules" });
    announced = true;
    emit(e);
  });
  if (!handled) return false;
  const hinted = q.messages.some((m) => m.role === "assistant" && hasLocationHint(m.content));
  if (!q.location && !hinted) emit({ t: "text", v: `\n\n${r.msg.location.hint}` });
  return true;
}

/** Claude хариулсан бол true (түлхүүргүй, эсвэл өдрийн хязгаар хэтэрсэн бол тайлбарлаад false). */
async function answerByClaude(
  deps: AnswerDeps,
  q: Question,
  r: Reading,
  location: Location,
  emit: (e: ChatEvent) => void,
): Promise<boolean> {
  if (!deps.assistant) {
    emit({ t: "meta", source: "rules", reason: "no_llm" });
    emit({ t: "text", v: r.msg.noLlm });
    return false;
  }
  if (!(await deps.limits.allowLlm(q.accountId))) {
    emit({ t: "meta", source: "gate", reason: "llm_daily_limit" });
    emit({ t: "text", v: r.msg.dailyLimit });
    return false;
  }
  emit({ t: "meta", source: "llm" });
  // Claude-д түүх хэрэглэгчийн мессежээр эхлэх ёстой (chat-ын анхны байршлын асуултыг хасна).
  const recent = q.messages.slice(-LLM_HISTORY);
  const history = recent
    .slice(recent.findIndex((m) => m.role === "user"))
    .map((m) => ({ role: m.role, content: m.content.slice(0, MAX_MESSAGE_CHARS) }));
  const tools = { search: deps.search, searchProducts: deps.searchProducts };
  await deps.assistant(history, location, tools, r.lang, emit, q.signal);
  return true;
}
