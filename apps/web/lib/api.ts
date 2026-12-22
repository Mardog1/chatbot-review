// Бүх хүсэлт gateway-ээр (/api) дамжина, тиймээс CORS хэрэггүй.
export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
  ) {
    super(code);
  }
}

export async function api<T>(path: string, init: RequestInit & { token?: string | null } = {}): Promise<T> {
  const headers: Record<string, string> = { "x-requested-with": "chatbot" };
  if (init.body) headers["content-type"] = "application/json";
  if (init.token) headers.authorization = `Bearer ${init.token}`;
  const res = await fetch(`/api${path}`, { ...init, headers, credentials: "same-origin", cache: "no-store" });
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, (data as { error?: string }).error ?? "unknown");
  return data as T;
}

const messages: Record<string, string> = {
  email_taken: "Энэ email бүртгэлтэй байна. Нэвтэрнэ үү.",
  invalid_credentials: "Email эсвэл нууц үг буруу байна.",
  email_not_verified: "Email баталгаажаагүй байна. Илгээсэн кодоо оруулна уу.",
  invalid_code: "Код буруу байна.",
  code_expired: "Кодын хугацаа дууссан. Шинэ код авна уу.",
  too_many_attempts: "Хэт олон удаа оролдлоо. Шинэ код авна уу.",
  otp_cooldown: "Түр хүлээгээд дахин оролдоно уу.",
  validation: "Оруулсан мэдээллээ шалгана уу.",
  profanity: "Хараалын үг ашиглахгүй байхыг хүсье.",
  community_rate_limited: "Богино хугацаанд олон зүйл бичлээ. Түр хүлээгээд дахин оролдоно уу.",
  consent_required: "Нийтлэхийн өмнө зөвшөөрлөө тэмдэглэнэ үү.",
  comment_not_found: "Хариулах гэсэн сэтгэгдэл устсан байна.",
  place_not_found: "Газар олдсонгүй.",
  chat_rate_limited: "Хэт олон мессеж илгээлээ. Түр хүлээнэ үү.",
  unauthorized: "Дахин нэвтэрнэ үү.",
};

export function errorText(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === 429 && !messages[err.code]) return "Хэт олон хүсэлт илгээлээ. Түр хүлээнэ үү.";
    return messages[err.code] ?? "Алдаа гарлаа. Дахин оролдоно уу.";
  }
  return "Сүлжээний алдаа. Дахин оролдоно уу.";
}

/**
 * Зөвхөн дотоод зам руу буцаана (open redirect-ээс сэргийлнэ). Browser-ийн адил задалж шалгана:
 * "//evil.com", "/\\evil.com", "/\t/evil.com" бүгд өөр origin болдог тул "/" болно.
 */
export function safeNext(next: string | null): string {
  if (!next?.startsWith("/")) return "/";
  const base = "http://internal.invalid";
  try {
    const url = new URL(next, base);
    const path = url.pathname + url.search + url.hash;
    // "/.//evil.com" нь ижил origin-той ч "//evil.com" болж хураагддаг.
    return url.origin === base && !path.startsWith("//") ? path : "/";
  } catch {
    return "/";
  }
}
