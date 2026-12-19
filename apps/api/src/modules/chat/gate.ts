import { hasProfanity } from "../../lexicon/profanity.js";
import { detectSmallTalk, isGibberish } from "../../lexicon/intents.js";

// Gate: LLM-ээс өмнө ажиллана. Энд хариулсан мессеж token зарцуулахгүй.
export type GateResult = { kind: "reply"; reason: string; text: string } | { kind: "pass" };

export const MAX_MESSAGE_CHARS = 500;

const REPLIES = {
  too_long: `Мессеж хэт урт байна. ${MAX_MESSAGE_CHARS} тэмдэгтээс богино бичнэ үү.`,
  profanity: "Хараалын үг ашиглахгүй байхыг хүсье 🙏 Юу хайж байгаагаа бичээрэй, туслахад бэлэн.",
  gibberish: "Уучлаарай, ойлгосонгүй 🙂 Жишээ нь: \"Ойрхон шатахуун түгээх газар\" эсвэл \"Өндөр үнэлгээтэй хоолны газар\" гэж асуугаарай.",
  greeting: "Сайн байна уу! 👋 Юу хайж байна? Хоол, кофе, шатахуун, гоо сайхан, кино гэх мэтээр ойрхон газрыг санал болгоё.",
  thanks: "Баярлалаа! 😊 Очсон газрынхаа review-г үлдээвэл бусдад их тус болно.",
  help: "Би танд ойрхон газрыг үнэлгээнд нь тулгуурлан санал болгоно. Жишээ: \"Ойрхон кофе шоп\", \"Хаанаас бензин авах вэ?\", \"Сайн review-тэй хоолны газар\".",
} as const;

export function gate(text: string): GateResult {
  const t = text.trim();
  if (t.length > MAX_MESSAGE_CHARS) return { kind: "reply", reason: "too_long", text: REPLIES.too_long };
  if (hasProfanity(t)) return { kind: "reply", reason: "profanity", text: REPLIES.profanity };
  const small = detectSmallTalk(t);
  if (small) return { kind: "reply", reason: small, text: REPLIES[small] };
  if (isGibberish(t)) return { kind: "reply", reason: "gibberish", text: REPLIES.gibberish };
  return { kind: "pass" };
}
