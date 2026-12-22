// Log руу хувийн мэдээлэл санамсаргүй орохоос сэргийлэх сүүлчийн хамгаалалт.
// Үндсэн дүрэм: chat-ын текст, хайлтын үг, байршил, email-ийг log-д огт дамжуулахгүй (docs/logging.md).

const RULES: [RegExp, string][] = [
  [/:\/\/[^\s/@]+@/g, "://[redacted]@"], // postgres://user:pass@host
  [/[^\s@<>"'(),;:]+@[^\s@<>"'(),;:]+\.[^\s@<>"'(),;:]+/g, "[email]"],
  [/\beyJ[\w-]+\.[\w-]+(\.[\w-]+)?/g, "[token]"],
  [/\bsk-[\w-]{8,}/g, "[key]"],
  [/-?\b\d{1,3}\.\d{4,}\b/g, "[coord]"],
  [/(?<![\w-])[6-9]\d{7}(?![\w-])/g, "[phone]"],
];

export function scrub(text: string): string {
  return RULES.reduce((s, [re, to]) => s.replace(re, to), text);
}

export interface LoggedError {
  type: string;
  message: string;
  code?: string;
  status?: number;
  table?: string;
  constraint?: string;
  stack?: string;
}

/**
 * Алдааг стандарт хэлбэрт оруулна. Зөвхөн зөвшөөрсөн талбарууд: PostgreSQL-ийн `detail`, `where`, `query`
 * зэрэгт хэрэглэгчийн утга (жишээ нь email) байдаг тул тэднийг авахгүй.
 */
export function serializeError(value: unknown): LoggedError {
  if (!(value instanceof Error)) return { type: "NonError", message: typeof value === "string" ? scrub(value) : "" };
  const e = value as Error & Record<"code" | "status" | "table" | "constraint", unknown>;
  const isDataError = typeof e.code === "string" && /^22\w{3}$/.test(e.code);
  // 22xxx: "invalid input syntax for type uuid: \"<хэрэглэгчийн утга>\""
  const message = scrub(isDataError ? e.message.replace(/"[^"]*"/g, '"[value]"') : e.message).slice(0, 500);
  const out: LoggedError = { type: e.name, message };
  if (typeof e.code === "string") out.code = e.code;
  if (typeof e.status === "number") out.status = e.status;
  if (typeof e.table === "string") out.table = e.table;
  if (typeof e.constraint === "string") out.constraint = e.constraint;
  // Stack-ийн эхэнд message давтагддаг: зөвхөн мөрүүдийг ("at ...") үлдээнэ.
  const frames = e.stack?.split("\n").filter((l) => /^\s+at /.test(l));
  if (frames?.length) out.stack = frames.slice(0, 15).join("\n");
  return out;
}
