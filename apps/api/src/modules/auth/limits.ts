import type { HitCounter } from "../../counter.js";
import { sha256 } from "./tokens.js";

const LOGIN_WINDOW_MS = 15 * 60_000;
const OTP_COOLDOWN_MS = 60_000;
const OTP_DAY_MS = 24 * 3_600_000;
/** Нэг хаяг руу өдөрт илгээх кодын тоо: код таах оролдлого, захидлаар дарамтлахыг хязгаарлана. */
const OTP_PER_DAY = 20;

/** Хүлээх секунд, эсвэл 0 бол зөвшөөрнө. */
type WaitSec = number;

/**
 * Email тус бүрийн хязгаар: IP-ийн хязгаарыг олон IP-ээс тойрсон ч үйлчилнэ. Email бүртгэлтэй эсэхээс үл хамааран
 * ижил тоолдог тул хариу нь бүртгэлтэй эсэхийг задруулахгүй. Түлхүүрт email биш, hash нь орно.
 */
export function createAuthLimits(count: HitCounter, loginsPerAccount: () => number) {
  return {
    async login(email: string): Promise<WaitSec> {
      const hit = await count(`auth:login:${sha256(email)}`, LOGIN_WINDOW_MS);
      return hit.count > loginsPerAccount() ? hit.ttlMs / 1000 : 0;
    },
    async otp(email: string): Promise<{ cooldown: WaitSec; daily: WaitSec }> {
      const key = sha256(email);
      const minute = await count(`auth:otp:${key}`, OTP_COOLDOWN_MS);
      if (minute.count > 1) return { cooldown: minute.ttlMs / 1000, daily: 0 };
      const day = await count(`auth:otp-day:${key}`, OTP_DAY_MS);
      return { cooldown: 0, daily: day.count > OTP_PER_DAY ? day.ttlMs / 1000 : 0 };
    },
  };
}

export type AuthLimits = ReturnType<typeof createAuthLimits>;
