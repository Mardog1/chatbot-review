import type { Messages } from "./i18n/mn";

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

export function errorText(err: unknown, t: Messages): string {
  if (!(err instanceof ApiError)) return t.error.network;
  const known = (t.errors as Record<string, string>)[err.code];
  return known ?? (err.status === 429 ? t.error.tooMany : t.error.generic);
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
