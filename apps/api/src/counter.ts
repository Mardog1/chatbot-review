import type { Redis } from "ioredis";

export interface Hit {
  /** Энэ цонхонд хэд дэх удаа вэ. */
  count: number;
  ttlMs: number;
}

/** Цонхны доторх тоолуур: rate limit, chat-ын хязгаарт. */
export type HitCounter = (key: string, windowMs: number) => Promise<Hit>;

const LUA = `
local n = redis.call('INCR', KEYS[1])
if n == 1 then redis.call('PEXPIRE', KEYS[1], ARGV[1]) end
return {n, redis.call('PTTL', KEYS[1])}`;

/** Санах ойд хадгалах түлхүүрийн дээд тоо: Redis удаан унасан ч санах ой дүүрэхгүй. */
const MAX_LOCAL_KEYS = 10_000;

export function createLocalCounter(now: () => number = Date.now): HitCounter {
  const hits = new Map<string, { count: number; until: number }>();
  return async (key, windowMs) => {
    const at = now();
    const old = hits.get(key);
    const hit = old && old.until > at ? old : { count: 0, until: at + windowMs };
    hit.count++;
    // Дахин оруулснаар саяхан хэрэглэсэн нь төгсгөлд орж, хамгийн хуучин нь эхэнд үлдэнэ.
    hits.delete(key);
    hits.set(key, hit);
    if (hits.size > MAX_LOCAL_KEYS) hits.delete(hits.keys().next().value!);
    return { count: hit.count, ttlMs: hit.until - at };
  };
}

/**
 * Redis-ээр тоолно (олон instance нэг хязгаартай). Redis унавал энэ процессын санах ойд тоолж үргэлжлүүлнэ:
 * апп зогсохгүй, гэхдээ нууц үг таах оролдлого, Claude-ийн зардал хязгааргүй болохгүй.
 */
export function createHitCounter(redis: Pick<Redis, "status" | "eval">): HitCounter {
  const local = createLocalCounter();
  return async (key, windowMs) => {
    // Холболтгүй үед Redis рүү илгээвэл дахин холбогдохыг хүлээж хүсэлт удна.
    if (redis.status !== "ready") return local(key, windowMs);
    try {
      const [count, ttlMs] = (await redis.eval(LUA, 1, key, windowMs)) as [number, number];
      return { count, ttlMs };
    } catch {
      return local(key, windowMs);
    }
  };
}

/** @fastify/rate-limit-ийн `store`: тоолохдоо HitCounter ашиглана. */
export function rateLimitStore(counter: HitCounter) {
  return class Store {
    prefix = "rate:";

    incr(ip: string, done: (err: Error | null, res?: { current: number; ttl: number }) => void, windowMs: number) {
      counter(this.prefix + ip, windowMs).then(
        ({ count, ttlMs }) => done(null, { current: count, ttl: ttlMs }),
        (err: Error) => done(err),
      );
    }

    /** Өөрийн хязгаартай route тусдаа тоологдоно. */
    child(route: object) {
      // Plugin routeInfo-г дамжуулдаг ч төрөлд нь тусгаагүй.
      const { method, url } = (route as { routeInfo: { method: string; url: string } }).routeInfo;
      const store = new Store();
      store.prefix = `rate:${method}${url}:`;
      return store;
    }
  };
}
