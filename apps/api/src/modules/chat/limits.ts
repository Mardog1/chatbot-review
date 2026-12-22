import type { HitCounter } from "../../counter.js";

const MINUTE_WINDOW_MS = 70_000;
const DAY_WINDOW_MS = 26 * 3_600_000;

/** Хэрэглэгч тус бүрийн chat-ын хязгаар. */
export function createChatLimits(count: HitCounter, max: () => { perMinute: number; llmPerDay: number }) {
  return {
    /** Энэ минутад дахин мессеж илгээж болох эсэх. */
    async allowMessage(accountId: string): Promise<boolean> {
      const minute = Math.floor(Date.now() / 60_000);
      return (await count(`chat:rl:${accountId}:${minute}`, MINUTE_WINDOW_MS)).count <= max().perMinute;
    },
    /** Өнөөдөр Claude-ээр дахин хариулж болох эсэх. */
    async allowLlm(accountId: string): Promise<boolean> {
      const day = new Date().toISOString().slice(0, 10);
      return (await count(`chat:llm:${accountId}:${day}`, DAY_WINDOW_MS)).count <= max().llmPerDay;
    },
  };
}

export type ChatLimits = ReturnType<typeof createChatLimits>;
