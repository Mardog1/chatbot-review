import type { FastifyRequest } from "fastify";
import type { HitCounter } from "./counter.js";
import { HttpError } from "./errors.js";

const WINDOW_MS = 10 * 60_000;

/** `requireAuth`-ийн ард ажиллах preHandler. */
export type LimitWrites = (req: FastifyRequest) => Promise<void>;

/** Нэг хэрэглэгчийн бичих үйлдлийн (бараа, review, санал, мэдэгдэл) нийт хязгаар: олон IP-ээс ч тойрохгүй. */
export function createWriteLimit(count: HitCounter, max: () => number): LimitWrites {
  return async (req) => {
    const hit = await count(`write:${req.accountId}`, WINDOW_MS);
    if (hit.count > max()) throw new HttpError(429, "rate_limited", hit.ttlMs / 1000);
  };
}
