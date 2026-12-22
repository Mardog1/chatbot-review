import { type Db, type Queryable, withTransaction } from "../../db.js";
import { HttpError } from "../../errors.js";
import { ANON_NAME } from "../reviews/service.js";

export const COMMUNITY_CONSENT_VERSION = "community-storage-v1";
/** Нэг хэрэглэгч `WINDOW_MIN` минутад хамгийн ихдээ хэдэн пост, сэтгэгдэл бичих вэ (спам). */
const MAX_RECENT = { posts: 10, comments: 40 } as const;
const WINDOW_MIN = 10;
const MAX_COMMENTS = 500;

export type Vote = -1 | 0 | 1;
export type PostSort = "hot" | "new";
/** praise = "юу нь болж байсан" бичсэн, critique = "юу нь болохгүй байсан" бичсэн, talk = асуулт, яриа. */
export type PostFilter = "praise" | "critique" | "talk";

export interface Post {
  id: string;
  placeId: string | null;
  good: string;
  bad: string;
  body: string;
  author: string;
  anonymous: boolean;
  score: number;
  myVote: Vote;
  commentCount: number;
  mine: boolean;
  createdAt: string;
}

export interface Comment {
  id: string;
  parentId: string | null;
  body: string;
  author: string;
  anonymous: boolean;
  /** Постыг бичсэн хүн. Нэргүй ба нэртэй бичсэн нь зөрвөл false (нэргүй зохиогчийг илчлэхгүй). */
  byPostAuthor: boolean;
  score: number;
  myVote: Vote;
  mine: boolean;
  deleted: boolean;
  createdAt: string;
}

interface AuthoredRow {
  id: string;
  account_id: string;
  body: string;
  anonymous: boolean;
  author_name: string | null;
  score: number;
  created_at: Date;
  my_vote: Vote;
}
interface PostRow extends AuthoredRow {
  place_id: string | null;
  good: string;
  bad: string;
  comment_count: number;
}
interface CommentRow extends AuthoredRow {
  parent_id: string | null;
  deleted: boolean;
}

const authorOf = (r: AuthoredRow) => (r.anonymous ? ANON_NAME : (r.author_name ?? ANON_NAME));

const toPost = (r: PostRow, viewer?: string): Post => ({
  id: r.id,
  placeId: r.place_id,
  good: r.good,
  bad: r.bad,
  body: r.body,
  author: authorOf(r),
  anonymous: r.anonymous,
  score: r.score,
  myVote: r.my_vote,
  commentCount: r.comment_count,
  mine: viewer === r.account_id,
  createdAt: r.created_at.toISOString(),
});

const toComment = (r: CommentRow, post: PostRow, viewer?: string): Comment => ({
  id: r.id,
  parentId: r.parent_id,
  body: r.deleted ? "" : r.body,
  author: r.deleted ? "" : authorOf(r),
  anonymous: r.anonymous,
  byPostAuthor: !r.deleted && r.account_id === post.account_id && r.anonymous === post.anonymous,
  score: r.score,
  myVote: r.my_vote,
  mine: !r.deleted && viewer === r.account_id,
  deleted: r.deleted,
  createdAt: r.created_at.toISOString(),
});

const FILTER_SQL: Record<PostFilter, string> = {
  praise: "p.good <> ''",
  critique: "p.bad <> ''",
  talk: "p.body <> ''",
};
// "Идэвхтэй": санал, сэтгэгдэл ихтэй, шинэ нь дээр; хугацаа өнгөрөх тусам доошилно.
const ORDER_SQL: Record<PostSort, string> = {
  hot: "(p.score + p.comment_count * 0.5 + 1) / power(extract(epoch FROM now() - p.created_at) / 3600 + 2, 1.5) DESC, p.created_at DESC, p.id DESC",
  new: "p.created_at DESC, p.id DESC",
};
const myVoteSql = (table: "post_votes" | "comment_votes", idExpr: string) =>
  `coalesce((SELECT v.value FROM community.${table} v WHERE v.target_id = ${idExpr} AND v.account_id::text = $1), 0) AS my_vote`;
const POST_SELECT = `SELECT p.*, ${myVoteSql("post_votes", "p.id")} FROM community.posts p`;

export function createCommunityService(db: Db, deps: { displayName: (accountId: string) => Promise<string | null> }) {
  const hasConsent = async (accountId: string, q: Queryable = db) =>
    Boolean((await q.query("SELECT 1 FROM community.consents WHERE account_id = $1", [accountId])).rowCount);

  /** Бичихээс өмнө: хадгалах зөвшөөрөл (анх удаа), спамын хязгаар. */
  const beforeWrite = async (tx: Queryable, accountId: string, consent: boolean, table: "posts" | "comments") => {
    if (consent) {
      await tx.query(
        "INSERT INTO community.consents (account_id, version) VALUES ($1, $2) ON CONFLICT (account_id) DO NOTHING",
        [accountId, COMMUNITY_CONSENT_VERSION],
      );
    } else if (!(await hasConsent(accountId, tx))) throw new HttpError(400, "consent_required");
    // Нэг хэрэглэгчийн зэрэг илгээсэн хүсэлтүүдийг дараалуулна, эс бөгөөс бүгд хуучин тоог хараад хязгаарыг давна.
    await tx.query("SELECT pg_advisory_xact_lock(hashtextextended($1, 0))", [`community:${accountId}`]);
    const recent = await tx.query<{ n: number }>(
      `SELECT count(*)::int AS n FROM community.${table}
       WHERE account_id = $1 AND created_at > now() - make_interval(mins => $2)`,
      [accountId, WINDOW_MIN],
    );
    if (recent.rows[0]!.n >= MAX_RECENT[table]) throw new HttpError(429, "community_rate_limited", WINDOW_MIN * 60);
  };

  const findPost = async (id: string, viewer?: string): Promise<PostRow | null> => {
    const r = await db.query<PostRow>(`${POST_SELECT} WHERE p.id = $2`, [viewer ?? "", id]);
    return r.rows[0] ?? null;
  };

  /** Санал: 1 дээш, -1 доош, 0 буцаах. Нийт оноог нэг transaction дотор зөрүүгээр нь шинэчилнэ. */
  const vote = (target: "post" | "comment", id: string, accountId: string, value: Vote) =>
    withTransaction(db, async (tx) => {
      const live = target === "post" ? "" : " AND NOT deleted";
      const found = await tx.query(`SELECT 1 FROM community.${target}s WHERE id = $1${live} FOR UPDATE`, [id]);
      if (!found.rowCount) throw new HttpError(404, "not_found");
      const before = await tx.query<{ value: Vote }>(
        `SELECT value FROM community.${target}_votes WHERE target_id = $1 AND account_id = $2`,
        [id, accountId],
      );
      if (value === 0) {
        await tx.query(`DELETE FROM community.${target}_votes WHERE target_id = $1 AND account_id = $2`, [
          id,
          accountId,
        ]);
      } else {
        await tx.query(
          `INSERT INTO community.${target}_votes (target_id, account_id, value) VALUES ($1, $2, $3)
           ON CONFLICT (target_id, account_id) DO UPDATE SET value = EXCLUDED.value`,
          [id, accountId, value],
        );
      }
      const r = await tx.query<{ score: number }>(
        `UPDATE community.${target}s SET score = score + $2 WHERE id = $1 RETURNING score`,
        [id, value - (before.rows[0]?.value ?? 0)],
      );
      return { score: r.rows[0]!.score, myVote: value };
    });

  return {
    hasConsent: (accountId: string) => hasConsent(accountId),
    vote,

    async listPosts(opts: {
      viewer?: string;
      sort: PostSort;
      filter?: PostFilter;
      placeId?: string;
      offset: number;
      limit: number;
    }): Promise<Post[]> {
      const params: unknown[] = [opts.viewer ?? "", opts.limit, opts.offset];
      const conds: string[] = [];
      if (opts.filter) conds.push(FILTER_SQL[opts.filter]);
      if (opts.placeId) {
        params.push(opts.placeId);
        conds.push(`p.place_id = $${params.length}`);
      }
      const r = await db.query<PostRow>(
        `${POST_SELECT} ${conds.length ? `WHERE ${conds.join(" AND ")}` : ""}
         ORDER BY ${ORDER_SQL[opts.sort]} LIMIT $2 OFFSET $3`,
        params,
      );
      return r.rows.map((row) => toPost(row, opts.viewer));
    },

    async getPost(id: string, viewer?: string): Promise<{ post: Post; comments: Comment[] } | null> {
      const row = await findPost(id, viewer);
      if (!row) return null;
      const c = await db.query<CommentRow>(
        `SELECT c.*, ${myVoteSql("comment_votes", "c.id")} FROM community.comments c
         WHERE c.post_id = $2 ORDER BY c.created_at, c.id LIMIT ${MAX_COMMENTS}`,
        [viewer ?? "", id],
      );
      return { post: toPost(row, viewer), comments: c.rows.map((x) => toComment(x, row, viewer)) };
    },

    async createPost(input: {
      accountId: string;
      placeId: string | null;
      good: string;
      bad: string;
      body: string;
      anonymous: boolean;
      consent: boolean;
    }): Promise<Post> {
      const name = input.anonymous ? null : await deps.displayName(input.accountId);
      return withTransaction(db, async (tx) => {
        await beforeWrite(tx, input.accountId, input.consent, "posts");
        const r = await tx.query<PostRow>(
          `INSERT INTO community.posts (account_id, place_id, good, bad, body, anonymous, author_name)
           VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *, 0 AS my_vote`,
          [input.accountId, input.placeId, input.good, input.bad, input.body, input.anonymous, name],
        );
        return toPost(r.rows[0]!, input.accountId);
      });
    },

    async createComment(input: {
      accountId: string;
      postId: string;
      parentId: string | null;
      body: string;
      anonymous: boolean;
      consent: boolean;
    }): Promise<Comment> {
      const name = input.anonymous ? null : await deps.displayName(input.accountId);
      return withTransaction(db, async (tx) => {
        await beforeWrite(tx, input.accountId, input.consent, "comments");
        const post = await tx.query<PostRow>(
          "UPDATE community.posts SET comment_count = comment_count + 1 WHERE id = $1 RETURNING *",
          [input.postId],
        );
        if (!post.rowCount) throw new HttpError(404, "not_found");
        if (input.parentId) {
          const parent = await tx.query(
            "SELECT 1 FROM community.comments WHERE id = $1 AND post_id = $2 AND NOT deleted FOR UPDATE",
            [input.parentId, input.postId],
          );
          if (!parent.rowCount) throw new HttpError(404, "comment_not_found");
        }
        const r = await tx.query<CommentRow>(
          `INSERT INTO community.comments (post_id, parent_id, account_id, body, anonymous, author_name)
           VALUES ($1,$2,$3,$4,$5,$6) RETURNING *, 0 AS my_vote`,
          [input.postId, input.parentId, input.accountId, input.body, input.anonymous, name],
        );
        return toComment(r.rows[0]!, post.rows[0]!, input.accountId);
      });
    },

    /** Зөвхөн өөрийн пост. Сэтгэгдэл, санал хамт устна. */
    async deletePost(id: string, accountId: string): Promise<void> {
      const r = await db.query("DELETE FROM community.posts WHERE id = $1 AND account_id = $2", [id, accountId]);
      if (!r.rowCount) throw new HttpError(404, "not_found");
    },

    /** Зөвхөн өөрийн сэтгэгдэл. Хариулттай бол мөр нь үлдэж, текст ба нэр нь баазаас арилна. */
    async deleteComment(id: string, accountId: string): Promise<void> {
      await withTransaction(db, async (tx) => {
        // Түгжих дараалал createComment-тэй ижил (пост → сэтгэгдэл), эс бөгөөс deadlock болно.
        const post = await tx.query<{ id: string }>(
          `SELECT id FROM community.posts
           WHERE id = (SELECT post_id FROM community.comments WHERE id = $1 AND account_id = $2 AND NOT deleted)
           FOR UPDATE`,
          [id, accountId],
        );
        if (!post.rowCount) throw new HttpError(404, "not_found");
        const removed = await tx.query(
          `DELETE FROM community.comments c WHERE c.id = $1 AND NOT c.deleted
           AND NOT EXISTS (SELECT 1 FROM community.comments k WHERE k.parent_id = c.id)`,
          [id],
        );
        const blanked = removed.rowCount
          ? removed
          : await tx.query(
              "UPDATE community.comments SET deleted = true, body = '', author_name = NULL WHERE id = $1 AND NOT deleted",
              [id],
            );
        // Хоёр хүсэлт зэрэг ирвэл хоёр дахь нь юу ч өөрчлөхгүй: тоог давхар хасахгүй.
        if (!blanked.rowCount) throw new HttpError(404, "not_found");
        await tx.query("UPDATE community.posts SET comment_count = comment_count - 1 WHERE id = $1", [
          post.rows[0]!.id,
        ]);
      });
    },
  };
}

export type CommunityService = ReturnType<typeof createCommunityService>;
