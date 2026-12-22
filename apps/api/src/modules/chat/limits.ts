import type { Redis } from "ioredis";

const MINUTE_KEY_TTL_SEC = 70;
const DAY_KEY_TTL_SEC = 26 * 3600;

/** Хэрэглэгч тус бүрийн chat-ын хязгаар (Redis тоолуур). */
export function createChatLimits(redis: Redis, max: () => { perMinute: number; llmPerDay: number }) {
  const count = async (key: string, ttlSec: number) => {
    const n = await redis.incr(key);
    if (n === 1) await redis.expire(key, ttlSec);
    return n;
  };
  return {
    /** Энэ минутад дахин мессеж илгээж болох эсэх. */
    async allowMessage(accountId: string): Promise<boolean> {
      const minute = Math.floor(Date.now() / 60_000);
      return (await count(`chat:rl:${accountId}:${minute}`, MINUTE_KEY_TTL_SEC)) <= max().perMinute;
    },
    /** Өнөөдөр Claude-ээр дахин хариулж болох эсэх. */
    async allowLlm(accountId: string): Promise<boolean> {
      const day = new Date().toISOString().slice(0, 10);
      return (await count(`chat:llm:${accountId}:${day}`, DAY_KEY_TTL_SEC)) <= max().llmPerDay;
    },
  };
}

export type ChatLimits = ReturnType<typeof createChatLimits>;
