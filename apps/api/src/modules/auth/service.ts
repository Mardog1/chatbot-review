import { randomInt, randomUUID } from "node:crypto";
import { hash, verify } from "@node-rs/argon2";
import type { Db } from "../../db.js";
import type { Mailer } from "./mailer.js";
import { newRefreshToken, sha256 } from "./tokens.js";

export const OTP_TTL_MIN = 5;
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_RESEND_COOLDOWN_SEC = 60;

export class AuthError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
  ) {
    super(code);
  }
}

/** Users модульд хэрэглэгч үүсгэх interface. Дараа нь event (`user.registered`) болж солигдоно. */
export interface UserProfiles {
  createProfile(accountId: string, displayName: string): Promise<void>;
}

export interface AuthDeps {
  db: Db;
  mailer: Mailer;
  otpPepper: string;
  refreshTtlDays: number;
  profiles: UserProfiles;
}

const otpHash = (pepper: string, accountId: string, code: string) => sha256(`${pepper}:${accountId}:${code}`);

/** Саяхан солигдсон refresh token-ийг дахин хүлээн авах хугацаа (секунд). */
const REUSE_GRACE_S = 30;

export function createAuthService(deps: AuthDeps) {
  const { db, mailer, otpPepper, refreshTtlDays, profiles } = deps;
  const dummyHash = hash(randomUUID());

  async function issueOtp(accountId: string, email: string): Promise<void> {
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
    await mailer.sendOtp(email, code);
  }

  async function issueSession(accountId: string, userAgent: string | undefined, familyId: string = randomUUID()) {
    const token = newRefreshToken();
    const row = await db.query<{ id: string }>(
      `INSERT INTO auth.refresh_tokens (account_id, family_id, token_hash, expires_at, user_agent)
       VALUES ($1, $2, $3, now() + make_interval(days => $4), $5) RETURNING id`,
      [accountId, familyId, sha256(token), refreshTtlDays, userAgent?.slice(0, 200) ?? null],
    );
    return { refreshToken: token, refreshId: row.rows[0]!.id };
  }

  return {
    async register(email: string, password: string, displayName: string) {
      const existing = await db.query<{ id: string; email_verified_at: Date | null }>(
        "SELECT id, email_verified_at FROM auth.accounts WHERE email = $1",
        [email],
      );
      const found = existing.rows[0];
      if (found?.email_verified_at) throw new AuthError(409, "email_taken");
      let accountId: string;
      const passwordHash = await hash(password);
      if (found) {
        // Баталгаажаагүй бүртгэлийг шинэ нууц үгээр шинэчилж, код дахин илгээнэ.
        accountId = found.id;
        await db.query("UPDATE auth.accounts SET password_hash = $2 WHERE id = $1", [accountId, passwordHash]);
      } else {
        const row = await db.query<{ id: string }>(
          "INSERT INTO auth.accounts (email, password_hash) VALUES ($1, $2) RETURNING id",
          [email, passwordHash],
        );
        accountId = row.rows[0]!.id;
        await profiles.createProfile(accountId, displayName);
      }
      await issueOtp(accountId, email).catch((err) => {
        if (!(err instanceof AuthError && err.code === "otp_cooldown")) throw err;
      });
      return { accountId };
    },

    async resendOtp(email: string) {
      const acc = await db.query<{ id: string; email_verified_at: Date | null }>(
        "SELECT id, email_verified_at FROM auth.accounts WHERE email = $1",
        [email],
      );
      const found = acc.rows[0];
      // Бүртгэл байгаа эсэхийг задруулахгүйн тулд үргэлж ижил хариу өгнө.
      if (!found || found.email_verified_at) return;
      await issueOtp(found.id, email);
    },

    async verifyEmail(email: string, code: string, userAgent?: string) {
      const acc = await db.query<{ id: string; email_verified_at: Date | null }>(
        "SELECT id, email_verified_at FROM auth.accounts WHERE email = $1",
        [email],
      );
      const found = acc.rows[0];
      if (!found) throw new AuthError(400, "invalid_code");
      if (found.email_verified_at) throw new AuthError(409, "already_verified");
      const otp = await db.query<{ id: string; code_hash: string; attempts: number; expired: boolean }>(
        `SELECT id, code_hash, attempts, expires_at < now() AS expired FROM auth.otp_codes
         WHERE account_id = $1 AND purpose = 'verify_email' AND consumed_at IS NULL
         ORDER BY created_at DESC LIMIT 1`,
        [found.id],
      );
      const row = otp.rows[0];
      if (!row || row.expired) throw new AuthError(400, "code_expired");
      if (row.attempts >= OTP_MAX_ATTEMPTS) throw new AuthError(429, "too_many_attempts");
      if (row.code_hash !== otpHash(otpPepper, found.id, code)) {
        await db.query("UPDATE auth.otp_codes SET attempts = attempts + 1 WHERE id = $1", [row.id]);
        throw new AuthError(400, "invalid_code");
      }
      await db.query("UPDATE auth.otp_codes SET consumed_at = now() WHERE id = $1", [row.id]);
      await db.query("UPDATE auth.accounts SET email_verified_at = now() WHERE id = $1", [found.id]);
      return { accountId: found.id, ...(await issueSession(found.id, userAgent)) };
    },

    async login(email: string, password: string, userAgent?: string) {
      const acc = await db.query<{ id: string; password_hash: string; email_verified_at: Date | null }>(
        "SELECT id, password_hash, email_verified_at FROM auth.accounts WHERE email = $1",
        [email],
      );
      const found = acc.rows[0];
      // Бүртгэлгүй үед ч hash шалгаж хариу өгөх хугацааг ойролцоо байлгана.
      const ok = await verify(found?.password_hash ?? (await dummyHash), password);
      if (!found || !ok) throw new AuthError(401, "invalid_credentials");
      if (!found.email_verified_at) throw new AuthError(403, "email_not_verified");
      return { accountId: found.id, ...(await issueSession(found.id, userAgent)) };
    },

    /**
     * Refresh token-ийг солино. Хуучин (ашигласан) token дахин ирвэл бүх гэр бүлийг хүчингүй болгоно.
     * Гэхдээ саяхан (REUSE_GRACE_S дотор) солигдсон token-ийг зөвшөөрнө: хуудас дахин ачаалах, өөр хуудас руу шилжихэд
     * browser refresh-ийн хариуг (шинэ cookie) хүлээж авалгүй тасалдаг тул хуучин cookie дахин ирдэг (INCIDENTS 2026-12-20).
     */
    async refresh(token: string, userAgent?: string) {
      const res = await db.query<{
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
         FROM auth.refresh_tokens WHERE token_hash = $1`,
        [sha256(token), REUSE_GRACE_S],
      );
      const row = res.rows[0];
      if (!row) throw new AuthError(401, "invalid_refresh");
      if (row.revoked_at && row.grace && !row.expired && row.replaced_by) {
        // Тасарсан хүсэлтийн дараах дахин оролдлого: орлуулсан token хэзээ ч ашиглагдаагүй (browser-т хүрээгүй) бол
        // түүнийг хүчингүй болгоод шинэ token өгнө. Орлуулсан token аль хэдийн ашиглагдсан бол энэ нь хулгай: доор гэр бүлийг хаана.
        const next = await issueSession(row.account_id, userAgent, row.family_id);
        const upd = await db.query(
          "UPDATE auth.refresh_tokens SET revoked_at = now(), replaced_by = $2 WHERE id = $1 AND revoked_at IS NULL",
          [row.replaced_by, next.refreshId],
        );
        if (upd.rowCount) {
          // Дахин тасарвал ч хуучин cookie ажиллахын тулд шинэ token руу заана.
          await db.query("UPDATE auth.refresh_tokens SET replaced_by = $2 WHERE id = $1", [row.id, next.refreshId]);
          return { accountId: row.account_id, ...next };
        }
        await db.query("UPDATE auth.refresh_tokens SET revoked_at = now() WHERE id = $1", [next.refreshId]);
      }
      if (row.revoked_at) {
        await db.query(
          "UPDATE auth.refresh_tokens SET revoked_at = now() WHERE family_id = $1 AND revoked_at IS NULL",
          [row.family_id],
        );
        throw new AuthError(401, "refresh_reused");
      }
      if (row.expired) throw new AuthError(401, "refresh_expired");
      const next = await issueSession(row.account_id, userAgent, row.family_id);
      // Зэрэг ирсэн хоёр хүсэлтийн зөвхөн нэг нь амжилттай солино.
      const upd = await db.query(
        "UPDATE auth.refresh_tokens SET revoked_at = now(), replaced_by = $2 WHERE id = $1 AND revoked_at IS NULL",
        [row.id, next.refreshId],
      );
      if (upd.rowCount === 0) {
        await db.query("UPDATE auth.refresh_tokens SET revoked_at = now() WHERE id = $1", [next.refreshId]);
        throw new AuthError(401, "refresh_reused");
      }
      return { accountId: row.account_id, ...next };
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
