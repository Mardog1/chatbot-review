import { type Db, withTransaction } from "../../db.js";
import { HttpError } from "../../errors.js";

export const CONSENT_VERSION = "review-storage-v1";

export interface Review {
  id: string;
  /** Газар эсвэл барааны id (targetType-аас хамаарна). Хуучин нэр нь placeId. */
  placeId: string;
  targetType: "place" | "product";
  rating: number;
  body: string;
  author: string; // нэргүй бол "Нэргүй хэрэглэгч"
  anonymous: boolean;
  score: number;
  voted: boolean;
  mine: boolean;
  createdAt: string;
}

export interface Stats {
  avg: number;
  count: number;
}

interface Row {
  id: string;
  place_id: string;
  target_type: "place" | "product";
  account_id: string;
  rating: number;
  body: string;
  anonymous: boolean;
  author_name: string | null;
  score: number;
  created_at: Date;
  voted?: boolean;
}

export const ANON_NAME = "Нэргүй хэрэглэгч";

const toReview = (r: Row, viewer?: string): Review => ({
  id: r.id,
  placeId: r.place_id,
  targetType: r.target_type,
  rating: r.rating,
  body: r.body,
  author: r.anonymous ? ANON_NAME : (r.author_name ?? ANON_NAME),
  anonymous: r.anonymous,
  score: r.score,
  voted: Boolean(r.voted),
  mine: viewer === r.account_id,
  createdAt: r.created_at.toISOString(),
});

export class ReviewError extends HttpError {}

export function createReviewsService(db: Db, deps: { displayName: (accountId: string) => Promise<string | null> }) {
  const select = (viewerParam: string) =>
    `SELECT r.*, EXISTS (SELECT 1 FROM reviews.votes v WHERE v.review_id = r.id AND v.account_id::text = ${viewerParam}) AS voted
     FROM reviews.reviews r`;

  const service = {
    /** Нэг хэрэглэгч нэг газарт нэг review. Дахин бичвэл шинэчилнэ. */
    async upsert(input: {
      accountId: string;
      placeId: string;
      targetType?: "place" | "product";
      rating: number;
      body: string;
      anonymous: boolean;
    }): Promise<{ review: Review; created: boolean }> {
      const name = input.anonymous ? null : await deps.displayName(input.accountId);
      return withTransaction(db, async (tx) => {
        await tx.query(
          "INSERT INTO reviews.consent_log (account_id, purpose, version) VALUES ($1, 'review_storage', $2)",
          [input.accountId, CONSENT_VERSION],
        );
        const r = await tx.query<Row & { created: boolean }>(
          `INSERT INTO reviews.reviews (place_id, account_id, rating, body, anonymous, author_name, target_type)
           VALUES ($1,$2,$3,$4,$5,$6,$7)
           ON CONFLICT (place_id, account_id) DO UPDATE
             SET rating = EXCLUDED.rating, body = EXCLUDED.body, anonymous = EXCLUDED.anonymous,
                 author_name = EXCLUDED.author_name, updated_at = now()
           RETURNING *, (xmax = 0) AS created`,
          [
            input.placeId,
            input.accountId,
            input.rating,
            input.body,
            input.anonymous,
            name,
            input.targetType ?? "place",
          ],
        );
        const row = r.rows[0]!;
        return { review: toReview(row, input.accountId), created: row.created };
      });
    },

    /** Шинэ review-ийн урсгал (cursor = сүүлийн review-ийн id). */
    async feed(opts: {
      viewer?: string;
      before?: string;
      limit?: number;
      placeId?: string;
      author?: string;
    }): Promise<Review[]> {
      const params: unknown[] = [opts.viewer ?? "", Math.min(opts.limit ?? 20, 50)];
      const conds: string[] = [];
      if (opts.author) {
        params.push(opts.author);
        conds.push(`r.account_id = $${params.length}`);
      }
      if (opts.placeId) {
        params.push(opts.placeId);
        conds.push(`r.place_id = $${params.length}`);
      }
      if (opts.before) {
        params.push(opts.before);
        conds.push(
          `(r.created_at, r.id) < (SELECT created_at, id FROM reviews.reviews WHERE id::text = $${params.length})`,
        );
      }
      const r = await db.query<Row>(
        `${select("$1")} ${conds.length ? `WHERE ${conds.join(" AND ")}` : ""} ORDER BY r.created_at DESC, r.id DESC LIMIT $2`,
        params,
      );
      return r.rows.map((row) => toReview(row, opts.viewer));
    },

    async stats(placeIds: string[]): Promise<Map<string, Stats>> {
      if (!placeIds.length) return new Map();
      const r = await db.query<{ place_id: string; avg: string; count: string }>(
        "SELECT place_id, avg(rating) AS avg, count(*) AS count FROM reviews.reviews WHERE place_id = ANY($1::uuid[]) GROUP BY place_id",
        [placeIds],
      );
      return new Map(
        r.rows.map((x) => [x.place_id, { avg: Math.round(Number(x.avg) * 10) / 10, count: Number(x.count) }]),
      );
    },

    /** Газар бүрийн хамгийн сүүлийн review-ийн огноо: шинэ review нь газар ажиллаж байгааг илтгэнэ (decision 0021). */
    async lastReviewAt(placeIds: string[]): Promise<Map<string, Date>> {
      if (!placeIds.length) return new Map();
      const r = await db.query<{ place_id: string; at: Date }>(
        "SELECT place_id, max(created_at) AS at FROM reviews.reviews WHERE place_id = ANY($1::uuid[]) GROUP BY place_id",
        [placeIds],
      );
      return new Map(r.rows.map((x) => [x.place_id, new Date(x.at)]));
    },

    /** Газар эсвэл барааны жагсаалтад дундаж үнэлгээг нэмнэ (review-гүй бол null). */
    async withRatings<T extends { id: string }>(items: T[]): Promise<(T & { rating: Stats | null })[]> {
      const stats = await service.stats(items.map((x) => x.id));
      return items.map((x) => ({ ...x, rating: stats.get(x.id) ?? null }));
    },

    /** Хэрэглэгчийн энэ газар/бараанд бичсэн review. Нэвтрээгүй эсвэл бичээгүй бол null. */
    async mine(targetId: string, accountId: string | undefined): Promise<Review | null> {
      if (!accountId) return null;
      const [own] = await service.feed({ placeId: targetId, viewer: accountId, author: accountId, limit: 1 });
      return own ?? null;
    },

    /** Upvote (Reddit шиг). on=false бол буцаана. */
    async vote(reviewId: string, accountId: string, on: boolean): Promise<{ score: number; voted: boolean }> {
      return withTransaction(db, async (tx) => {
        const exists = await tx.query("SELECT 1 FROM reviews.reviews WHERE id = $1 FOR UPDATE", [reviewId]);
        if (!exists.rowCount) throw new ReviewError(404, "not_found");
        const changed = await tx.query(
          on
            ? "INSERT INTO reviews.votes (review_id, account_id) VALUES ($1,$2) ON CONFLICT DO NOTHING"
            : "DELETE FROM reviews.votes WHERE review_id = $1 AND account_id = $2",
          [reviewId, accountId],
        );
        const delta = changed.rowCount ? (on ? 1 : -1) : 0;
        const r = await tx.query<{ score: number }>(
          "UPDATE reviews.reviews SET score = score + $2 WHERE id = $1 RETURNING score",
          [reviewId, delta],
        );
        return { score: r.rows[0]!.score, voted: on };
      });
    },
  };
  return service;
}

export type ReviewsService = ReturnType<typeof createReviewsService>;
