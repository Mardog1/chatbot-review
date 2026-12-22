import type { ChatMessages } from "../../i18n/chat/index.js";
import { hasCjk } from "../../lexicon/foreign.js";
import { detectSmallTalk, isGibberish } from "../../lexicon/intents.js";
import { hasProfanity } from "../../lexicon/profanity.js";

// Gate: LLM-ээс өмнө ажиллана. Энд хариулсан мессеж token зарцуулахгүй.
export type GateResult = { kind: "reply"; reason: string; text: string } | { kind: "pass" };

export const MAX_MESSAGE_CHARS = 500;

/** `text`: эх мессеж. `canonical`: дүрмүүдэд зориулсан хэлбэр (монгол бол `text`-тэй ижил, `lexicon/foreign.ts`). */
export function gate(text: string, canonical: string, replies: ChatMessages["gate"]): GateResult {
  const t = text.trim();
  if (t.length > MAX_MESSAGE_CHARS) {
    return { kind: "reply", reason: "too_long", text: replies.too_long(MAX_MESSAGE_CHARS) };
  }
  if (hasProfanity(t)) return { kind: "reply", reason: "profanity", text: replies.profanity };
  const small = detectSmallTalk(canonical);
  if (small) return { kind: "reply", reason: small, text: replies[small] };
  if (!hasCjk(t) && isGibberish(t)) return { kind: "reply", reason: "gibberish", text: replies.gibberish };
  return { kind: "pass" };
}
