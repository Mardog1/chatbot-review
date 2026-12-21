import type { Db } from "../../db.js";

/** Сонирхол болох сэдэв: газрын ангилал ("food") эсвэл барааны ангилал ("product:beauty"). */
export const TOPIC_RE = /^(product:)?[a-z_]{2,24}$/;

/** Дохионы жин: chat-д асуусан < хадгалсан < review бичсэн. */
export const SIGNAL_WEIGHT = { chat: 1, save: 2, review: 3 } as const;
export type SignalKind = keyof typeof SIGNAL_WEIGHT;

/** Хуучин дохио 30 хоног тутамд хагасаар буурна: хэрэглэгчийн одоогийн сонирхол давамгайлна. */
const HALF_LIFE_S = 30 * 86400;
const MAX_CHOSEN = 12;

export function createInterestsService(db: Db) {
  const enabled = async (accountId: string) => {
    const r = await db.query<{ personalize: boolean }>("SELECT personalize FROM users.profiles WHERE account_id = $1", [
      accountId,
    ]);
    return r.rows[0]?.personalize ?? false;
  };
  return {
    async chosen(accountId: string): Promise<string[]> {
      const r = await db.query<{ topic: string }>(
        "SELECT topic FROM users.interests WHERE account_id = $1 ORDER BY created_at, topic",
        [accountId],
      );
      return r.rows.map((x) => x.topic);
    },
    async setChosen(accountId: string, topics: string[]): Promise<string[]> {
      const uniq = [...new Set(topics)].filter((t) => TOPIC_RE.test(t)).slice(0, MAX_CHOSEN);
      // Нэг statement (pool дээр BEGIN/COMMIT өөр холболтод очиж болно).
      await db.query(
        `WITH del AS (DELETE FROM users.interests WHERE account_id = $1 AND NOT (topic = ANY($2::text[])))
         INSERT INTO users.interests (account_id, topic) SELECT $1, unnest($2::text[]) ON CONFLICT DO NOTHING`,
        [accountId, uniq],
      );
      return this.chosen(accountId);
    },
    personalize: enabled,
    /** Хувийн санал унтраавал анзаарсан дохиог бүгдийг устгана (хэрэглэгчийн өөрийн сонголт). */
    async setPersonalize(accountId: string, on: boolean): Promise<void> {
      await db.query("UPDATE users.profiles SET personalize = $2 WHERE account_id = $1", [accountId, on]);
      if (!on) await db.query("DELETE FROM users.interest_signals WHERE account_id = $1", [accountId]);
    },
    /** Далд дохио нэмнэ. Хэрэглэгч хувийн саналыг унтраасан бол юу ч хадгалахгүй. */
    async record(accountId: string, topics: Iterable<string>, kind: SignalKind): Promise<void> {
      const list = [...new Set(topics)].filter((t) => TOPIC_RE.test(t));
      if (!list.length || !(await enabled(accountId))) return;
      await db.query(
        `INSERT INTO users.interest_signals AS s (account_id, topic, score)
         SELECT $1, t, $3 FROM unnest($2::text[]) AS t
         ON CONFLICT (account_id, topic) DO UPDATE
           SET score = s.score * power(0.5, extract(epoch FROM now() - s.updated_at) / $4) + EXCLUDED.score,
               updated_at = now()`,
        [accountId, list, SIGNAL_WEIGHT[kind], HALF_LIFE_S],
      );
    },
    /** Санал болгох сэдвүүд (оноогүй, зөвхөн дараалал). Сонгосныг давтахгүй. */
    async suggested(accountId: string, limit = 4): Promise<string[]> {
      if (!(await enabled(accountId))) return [];
      const r = await db.query<{ topic: string }>(
        `SELECT s.topic FROM users.interest_signals s
         WHERE s.account_id = $1
           AND NOT EXISTS (SELECT 1 FROM users.interests i WHERE i.account_id = s.account_id AND i.topic = s.topic)
           AND s.score * power(0.5, extract(epoch FROM now() - s.updated_at) / $3) >= 1.5
         ORDER BY s.score * power(0.5, extract(epoch FROM now() - s.updated_at) / $3) DESC, s.topic
         LIMIT $2`,
        [accountId, limit, HALF_LIFE_S],
      );
      return r.rows.map((x) => x.topic);
    },
  };
}

export type InterestsService = ReturnType<typeof createInterestsService>;
