import { randomInt, randomUUID } from "node:crypto";
import { hash, verify } from "@node-rs/argon2";
import { type Db, type Queryable, withTransaction } from "../../db.js";
import { HttpError } from "../../errors.js";
import type { Lang } from "../../i18n/lang.js";
import type { AuthLimits } from "./limits.js";
import type { Mailer } from "./mailer.js";
import { newRefreshToken, sha256 } from "./tokens.js";

export const OTP_TTL_MIN = 5;
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_RESEND_COOLDOWN_SEC = 60;

export class AuthError extends HttpError {}

/** Users модульд хэрэглэгч үүсгэх interface. Дараа нь event (`user.registered`) болж солигдоно. */
export interface UserProfiles {
  /** Email баталгаажихад дуудна (profile үүсгэнэ, эсвэл нэрийг солино). */
  setProfile(accountId: string, displayName: string): Promise<void>;
}

export interface VerifyOptions {
  registrationToken?: string;
  /** Cookie-гүй үед хэрэглэгчийн дахин оруулсан нууц үг, нэр. */
  password?: string;
  displayName?: string;
  userAgent?: string;
}

/** Бүртгүүлэх оролдлого (`reg` cookie) хүчинтэй хугацаа. */
export const REGISTRATION_TTL_HOURS = 24;

export const defaultName = (email: string) => email.split("@")[0]!;

export interface AuthDeps {
  db: Db;
  mailer: Mailer;
  otpPepper: string;
  refreshTtlDays: number;
  profiles: UserProfiles;
  limits: AuthLimits;
}

const otpHash = (pepper: string, accountId: string, code: string) => sha256(`${pepper}:${accountId}:${code}`);

/** Сая илгээсэн код хүчинтэй хэвээр: дахин захидал явуулахгүй ч хүсэлт амжилттай. */
const ignoreCooldown = (err: unknown) => {
  if (!(err instanceof AuthError && err.code === "otp_cooldown")) throw err;
};

/** Саяхан солигдсон refresh token-ийг дахин хүлээн авах хугацаа (секунд). */
const REUSE_GRACE_S = 30;

export function createAuthService(deps: AuthDeps) {
  const { db, mailer, otpPepper, refreshTtlDays, profiles, limits } = deps;
  const dummyHash = hash(randomUUID());

  async function issueOtp(accountId: string, email: string, lang: Lang): Promise<void> {
    const last = await db.query<{ created_at: Date }>(
      "SELECT created_at FROM auth.otp_codes WHERE account_id = $1 AND purpose = 'verify_email' ORDER BY created_at DESC LIMIT 1",
      [accountId],
    );
    const lastAt = last.rows[0]?.created_at;
    if (lastAt && Date.now() - lastAt.getTime() < OTP_RESEND_COOLDOWN_SEC * 1000) {
      throw new AuthError(429, "otp_cooldown");
    }
    const code = randomInt(0, 1_000_000).toString().padStart(6, "0");
    // Шинэ код гарахад өмнөх идэвхтэй кодууд хүчингүй болно.
    await db.query(
      "UPDATE auth.otp_codes SET consumed_at = now() WHERE account_id = $1 AND purpose = 'verify_email' AND consumed_at IS NULL",
      [accountId],
    );
    await db.query(
      `INSERT INTO auth.otp_codes (account_id, purpose, code_hash, expires_at)
       VALUES ($1, 'verify_email', $2, now() + make_interval(mins => $3))`,
      [accountId, otpHash(otpPepper, accountId, code), OTP_TTL_MIN],
    );
    await mailer.sendOtp(email, code, lang);
  }

  async function savePending(accountId: string, passwordHash: string, displayName: string): Promise<string> {
    const token = newRefreshToken();
    await db.query("DELETE FROM auth.pending_registrations WHERE account_id = $1 AND expires_at < now()", [accountId]);
    await db.query(
      `INSERT INTO auth.pending_registrations (token_hash, account_id, password_hash, display_name, expires_at)
       VALUES ($1, $2, $3, $4, now() + make_interval(hours => $5))`,
      [sha256(token), accountId, passwordHash, displayName, REGISTRATION_TTL_HOURS],
    );
    return token;
  }

  async function findPending(accountId: string, token: string | undefined) {
    if (!token) return null;
    const r = await db.query<{ passwordHash: string; displayName: string }>(
      `SELECT password_hash AS "passwordHash", display_name AS "displayName" FROM auth.pending_registrations
       WHERE token_hash = $1 AND account_id = $2 AND expires_at > now()`,
      [sha256(token), accountId],
    );
    return r.rows[0] ?? null;
  }

  async function issueSession(
    accountId: string,
    userAgent: string | undefined,
    familyId: string = randomUUID(),
    tx: Queryable = db,
  ) {
    const token = newRefreshToken();
    const row = await tx.query<{ id: string }>(
      `INSERT INTO auth.refresh_tokens (account_id, family_id, token_hash, expires_at, user_agent)
       VALUES ($1, $2, $3, now() + make_interval(days => $4), $5) RETURNING id`,
      [accountId, familyId, sha256(token), refreshTtlDays, userAgent?.slice(0, 200) ?? null],
    );
    return { refreshToken: token, refreshId: row.rows[0]!.id };
  }

  async function rotateRefreshToken(tx: Queryable, token: string, userAgent: string | undefined) {
    const res = await tx.query<{
      id: string;
      account_id: string;
      family_id: string;
      revoked_at: Date | null;
      expired: boolean;
      replaced_by: string | null;
      grace: boolean;
    }>(
      `SELECT id, account_id, family_id, revoked_at, replaced_by, expires_at < now() AS expired,
              (replaced_by IS NOT NULL AND revoked_at > now() - make_interval(secs => $2)) AS grace
       FROM auth.refresh_tokens WHERE token_hash = $1 FOR UPDATE`,
      [sha256(token), REUSE_GRACE_S],
    );
    const row = res.rows[0];
    if (!row) return new AuthError(401, "invalid_refresh");
    /** `tokenId` хүчинтэй хэвээр бол хүчингүй болгож шинэ session гаргана. */
    const replace = async (tokenId: string) => {
      const active = await tx.query(
        "SELECT 1 FROM auth.refresh_tokens WHERE id = $1 AND revoked_at IS NULL FOR UPDATE",
        [tokenId],
      );
      if (!active.rowCount) return null;
      const next = await issueSession(row.account_id, userAgent, row.family_id, tx);
      await tx.query("UPDATE auth.refresh_tokens SET revoked_at = now(), replaced_by = $2 WHERE id = $1", [
        tokenId,
        next.refreshId,
      ]);
      return { accountId: row.account_id, ...next };
    };

    if (!row.revoked_at) return row.expired ? new AuthError(401, "refresh_expired") : (await replace(row.id))!;

    if (row.grace && row.replaced_by && !row.expired) {
      // Тасарсан хүсэлтийн дараах дахин оролдлого, эсвэл зэрэг нээлттэй өөр tab: орлуулсан token хараахан
      // ашиглагдаагүй бол түүнийг солино. Аль хэдийн ашиглагдсан бол энэ нь хулгай: доор гэр бүлийг хаана.
      const session = await replace(row.replaced_by);
      if (session) {
        // Дахин тасарвал ч хуучин cookie ажиллахын тулд шинэ token руу заана.
        await tx.query("UPDATE auth.refresh_tokens SET replaced_by = $2 WHERE id = $1", [row.id, session.refreshId]);
        return session;
      }
    }
    await tx.query("UPDATE auth.refresh_tokens SET revoked_at = now() WHERE family_id = $1 AND revoked_at IS NULL", [
      row.family_id,
    ]);
    return new AuthError(401, "refresh_reused");
  }

  return {
    /**
     * Нууц үгийг бүртгэлд шууд биш, энэ browser-ийн оролдлогод хадгална (decision 0025): өөр хүн ижил email-ээр
     * бүртгүүлсэн ч түүний нууц үг баталгаажсан бүртгэлд орохгүй. Буцаасан token-ыг cookie-д хадгална.
     */
    async register(email: string, password: string, displayName: string, lang: Lang) {
      const { daily } = await limits.otp(email);
      if (daily) throw new AuthError(429, "rate_limited", daily);
      const passwordHash = await hash(password);
      // Баталгаажаагүй бүртгэлийн password_hash зөвхөн login үед "баталгаажаагүй" гэж хариулахад хэрэгтэй.
      const row = await db.query<{ id: string }>(
        `INSERT INTO auth.accounts AS a (email, password_hash) VALUES ($1, $2)
         ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash WHERE a.email_verified_at IS NULL
         RETURNING id`,
        [email, passwordHash],
      );
      const accountId = row.rows[0]?.id;
      if (!accountId) throw new AuthError(409, "email_taken");
      const registrationToken = await savePending(accountId, passwordHash, displayName);
      await issueOtp(accountId, email, lang).catch(ignoreCooldown);
      return { registrationToken };
    },

    async resendOtp(email: string, lang: Lang) {
      const wait = await limits.otp(email);
      if (wait.cooldown || wait.daily) throw new AuthError(429, "otp_cooldown", wait.cooldown || wait.daily);
      const acc = await db.query<{ id: string; email_verified_at: Date | null }>(
        "SELECT id, email_verified_at FROM auth.accounts WHERE email = $1",
        [email],
      );
      const found = acc.rows[0];
      // Бүртгэл байгаа эсэхийг задруулахгүйн тулд үргэлж ижил хариу өгнө.
      if (!found || found.email_verified_at) return;
      await issueOtp(found.id, email, lang).catch(ignoreCooldown);
    },

    /**
     * Нууц үгийг код оруулж буй browser-ийн оролдлогоос (`registrationToken`) авна. Өөр төхөөрөмж дээр эсвэл cookie
     * алга болсон бол код зөв үед `password_required` буцааж, хэрэглэгчээс нууц үгийг дахин авна.
     */
    async verifyEmail(email: string, code: string, opts: VerifyOptions = {}) {
      const acc = await db.query<{ id: string; email_verified_at: Date | null }>(
        "SELECT id, email_verified_at FROM auth.accounts WHERE email = $1",
        [email],
      );
      const found = acc.rows[0];
      if (!found) throw new AuthError(400, "invalid_code");
      if (found.email_verified_at) throw new AuthError(409, "already_verified");
      const otp = await db.query<{ id: string; code_hash: string; expired: boolean }>(
        `SELECT id, code_hash, expires_at < now() AS expired FROM auth.otp_codes
         WHERE account_id = $1 AND purpose = 'verify_email' AND consumed_at IS NULL
         ORDER BY created_at DESC LIMIT 1`,
        [found.id],
      );
      const row = otp.rows[0];
      if (!row || row.expired) throw new AuthError(400, "code_expired");
      // Оролдлогыг шалгахаас ӨМНӨ нэг statement-ээр тоолно: зэрэг илгээсэн олон таамаг хязгаарыг давахгүй.
      const attempt = await db.query(
        "UPDATE auth.otp_codes SET attempts = attempts + 1 WHERE id = $1 AND attempts < $2 AND consumed_at IS NULL",
        [row.id, OTP_MAX_ATTEMPTS],
      );
      if (!attempt.rowCount) throw new AuthError(429, "too_many_attempts");
      if (row.code_hash !== otpHash(otpPepper, found.id, code)) throw new AuthError(400, "invalid_code");

      const chosen = opts.password
        ? { passwordHash: await hash(opts.password), displayName: opts.displayName ?? defaultName(email) }
        : await findPending(found.id, opts.registrationToken);
      if (!chosen) throw new AuthError(409, "password_required");

      await profiles.setProfile(found.id, chosen.displayName);
      return withTransaction(db, async (tx) => {
        const used = await tx.query(
          "UPDATE auth.otp_codes SET consumed_at = now() WHERE id = $1 AND consumed_at IS NULL",
          [row.id],
        );
        if (!used.rowCount) throw new AuthError(400, "code_expired");
        await tx.query("UPDATE auth.accounts SET email_verified_at = now(), password_hash = $2 WHERE id = $1", [
          found.id,
          chosen.passwordHash,
        ]);
        await tx.query("DELETE FROM auth.pending_registrations WHERE account_id = $1", [found.id]);
        return { accountId: found.id, ...(await issueSession(found.id, opts.userAgent, randomUUID(), tx)) };
      });
    },

    async login(email: string, password: string, userAgent?: string) {
      const wait = await limits.login(email);
      if (wait) throw new AuthError(429, "rate_limited", wait);
      const acc = await db.query<{ id: string; password_hash: string; email_verified_at: Date | null }>(
        "SELECT id, password_hash, email_verified_at FROM auth.accounts WHERE email = $1",
        [email],
      );
      const found = acc.rows[0];
      // Бүртгэлгүй үед ч hash шалгаж хариу өгөх хугацааг ойролцоо байлгана.
      const ok = await verify(found?.password_hash ?? (await dummyHash), password);
      if (!found || !ok) throw new AuthError(401, "invalid_credentials");
      if (!found.email_verified_at) {
        // Нууц үгээ сая зөв оруулсан: энэ browser-т код оруулахад дахин асуухгүй.
        return { registrationToken: await savePending(found.id, found.password_hash, defaultName(email)) };
      }
      return { accountId: found.id, ...(await issueSession(found.id, userAgent)) };
    },

    /**
     * Refresh token-ийг солино. Хуучин (ашигласан) token дахин ирвэл бүх гэр бүлийг хүчингүй болгоно.
     * Гэхдээ саяхан (REUSE_GRACE_S дотор) солигдсон token-ийг зөвшөөрнө: хуудас дахин ачаалах, өөр хуудас руу шилжихэд
     * browser refresh-ийн хариуг (шинэ cookie) хүлээж авалгүй тасалдаг тул хуучин cookie дахин ирдэг (INCIDENTS 2026-12-20).
     */
    async refresh(token: string, userAgent?: string) {
      // Transaction ба мөрийн түгжээ (FOR UPDATE): хоёр tab зэрэг шинэчлэхэд хоёр дахь нь эхнийх дуустал хүлээж,
      // "саяхан солигдсон" замаар орно (өмнө нь 401 авч, cookie устаж хэрэглэгч гардаг байсан, INCIDENTS 2026-12-22).
      // Гэр бүлийг хаах нь хадгалагдах ёстой тул алдааг transaction дотроос шидэхгүй, буцаана.
      const result = await withTransaction(db, (tx) => rotateRefreshToken(tx, token, userAgent));
      if (result instanceof AuthError) throw result;
      return result;
    },

    async logout(token: string) {
      const res = await db.query<{ family_id: string }>(
        "SELECT family_id FROM auth.refresh_tokens WHERE token_hash = $1",
        [sha256(token)],
      );
      const fam = res.rows[0]?.family_id;
      if (fam) {
        await db.query(
          "UPDATE auth.refresh_tokens SET revoked_at = now() WHERE family_id = $1 AND revoked_at IS NULL",
          [fam],
        );
      }
    },
  };
}

export type AuthService = ReturnType<typeof createAuthService>;
