import { z } from "zod";
import { HttpError } from "../../errors.js";
import { hasProfanity } from "../../lexicon/profanity.js";

/** Нэргүй бичвэрт харагдах нэр (`reviews/service.ts` ANON_NAME): хэн нэгэн үүгээр дүр эсгэхгүй. */
const RESERVED = "нэргүй хэрэглэгч";
/** Удирдлагын болон бичих чиглэл эргүүлэх, харагдахгүй тэмдэгтүүд. Emoji-д хэрэгтэй ZWJ (U+200D) үлдэнэ. */
const HIDDEN = /[\p{Cc}\u200b\u200e\u200f\u202a-\u202e\u2060\u2066-\u2069\ufeff]/gu;
const VISIBLE = /[\p{L}\p{N}\p{P}\p{S}]/u;

/** Бусдад харагдах нэр. */
export const DisplayName = z
  .string()
  .max(80)
  .transform((s) => s.replace(HIDDEN, "").replace(/\s+/g, " ").trim())
  .pipe(z.string().max(40).regex(VISIBLE))
  .refine((s) => s.toLowerCase() !== RESERVED)
  .transform((s) => {
    if (hasProfanity(s)) throw new HttpError(400, "profanity");
    return s;
  });
