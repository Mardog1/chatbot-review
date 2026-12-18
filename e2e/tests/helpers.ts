import { expect, type APIRequestContext } from "@playwright/test";

export const MAILPIT = process.env.MAILPIT_URL ?? "http://localhost:8025";

export function uniqueEmail(tag: string): string {
  return `${tag}-${Date.now()}-${Math.floor(Math.random() * 1e6)}@e2e.test`;
}

/** Mailpit-ээс тухайн хаяг руу ирсэн хамгийн сүүлийн OTP кодыг авна. */
export async function readOtp(request: APIRequestContext, email: string): Promise<string> {
  let code: string | undefined;
  await expect
    .poll(
      async () => {
        const res = await request.get(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}`);
        const data = (await res.json()) as { messages: { Subject: string }[] };
        code = data.messages[0]?.Subject.match(/(\d{6})/)?.[1];
        return code;
      },
      { timeout: 10_000 },
    )
    .toBeTruthy();
  return code!;
}

export const CSRF = { "x-requested-with": "chatbot" };
