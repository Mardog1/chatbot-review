import { en } from "./en";
import { ja } from "./ja";
import { ko } from "./ko";
import type { Lang } from "./langs";
import { type Messages, mn } from "./mn";
import { zh } from "./zh";

export const DICTIONARIES: Record<Lang, Messages> = { mn, en, ja, zh, ko };
