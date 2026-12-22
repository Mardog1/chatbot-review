import type { Lang } from "../lang.js";
import { en } from "./en.js";
import { ja } from "./ja.js";
import { ko } from "./ko.js";
import { type ChatMessages, mn } from "./mn.js";
import { zh } from "./zh.js";

export type { ChatMessages };
export const CHAT_MESSAGES: Record<Lang, ChatMessages> = { mn, en, ja, zh, ko };

const ALL = Object.values(CHAT_MESSAGES);
/** Бот өмнө нь "хаана байна" гэж асуусан эсэх. Хэрэглэгч дундуур нь хэлээ сольсон байж болох тул бүх хэлээр шалгана. */
export const asksWhere = (botText: string) => ALL.some((m) => botText.includes(m.location.askMark));
export const hasLocationHint = (botText: string) => ALL.some((m) => botText.includes(m.location.hintMark));
