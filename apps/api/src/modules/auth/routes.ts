import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import { LANGS } from "../../i18n/lang.js";
import { AuthError, type AuthService, defaultName, REGISTRATION_TTL_HOURS } from "./service.js";
import type { KeySet } from "./tokens.js";
import { signAccessToken } from "./tokens.js";

export const REFRESH_COOKIE = "rt";
/** Бүртгүүлсэн browser-ийг таних token (decision 0025). */
const REGISTRATION_COOKIE = "reg";
const COOKIE_PATH = "/api/auth";

const Email = z
  .email()
  .max(254)
  .transform((e) => e.trim().toLowerCase());
const Password = z.string().min(8).max(128);
const DisplayName = z.string().trim().min(1).max(40);
/** Кодтой захидлын хэл. */
const MailLang = z.enum(LANGS).default("mn");
const Code = z.string().regex(/^\d{6}$/);

interface Opts {
  auth: AuthService;
  keys: KeySet;
  issuer: string;
  accessTtlSec: number;
  refreshTtlDays: number;
  cookieSecure: boolean;
  /** Хүсэлт бүрт уншина: ажиллаж байх үед өөрчлөгдөж болно. */
  authRateLimitPerMin: () => number;
}

export async function authRoutes(app: FastifyInstance, opts: Opts) {
  const { auth, keys, issuer, accessTtlSec, refreshTtlDays, cookieSecure } = opts;
  const strict = { config: { rateLimit: { max: opts.authRateLimitPerMin, timeWindow: "1 minute" } } };

  const cookieOpts = { path: COOKIE_PATH, httpOnly: true, secure: cookieSecure, sameSite: "strict" } as const;
  const setRefreshCookie = (reply: FastifyReply, token: string) =>
    reply.setCookie(REFRESH_COOKIE, token, { ...cookieOpts, maxAge: refreshTtlDays * 24 * 3600 });
  const clearRefreshCookie = (reply: FastifyReply) => reply.clearCookie(REFRESH_COOKIE, cookieOpts);
  const setRegistrationCookie = (reply: FastifyReply, token: string) =>
    reply.setCookie(REGISTRATION_COOKIE, token, { ...cookieOpts, maxAge: REGISTRATION_TTL_HOURS * 3600 });

  const session = async (reply: FastifyReply, accountId: string, refreshToken: string) => {
    setRefreshCookie(reply, refreshToken);
    const accessToken = await signAccessToken(keys, issuer, accountId, accessTtlSec);
    return { accessToken, expiresIn: accessTtlSec };
  };

  // Cookie-оор ажилладаг endpoint-уудыг CSRF-ээс хамгаална: SameSite=Strict + тусгай header.
  const requireCsrfHeader = async (req: FastifyRequest) => {
    if (req.headers["x-requested-with"] !== "chatbot") throw new AuthError(403, "csrf");
  };

  app.post("/auth/register", strict, async (req, reply) => {
    const body = z
      .object({
        email: Email,
        password: Password,
        displayName: DisplayName.optional(),
        lang: MailLang,
      })
      .parse(req.body);
    const name = body.displayName ?? defaultName(body.email);
    const { registrationToken } = await auth.register(body.email, body.password, name, body.lang);
    setRegistrationCookie(reply, registrationToken);
    return reply.code(201).send({ status: "verification_sent" });
  });

  app.post("/auth/otp/resend", strict, async (req, reply) => {
    const body = z.object({ email: Email, lang: MailLang }).parse(req.body);
    await auth.resendOtp(body.email, body.lang);
    return reply.code(202).send({ status: "ok" });
  });

  app.post("/auth/verify", strict, async (req, reply) => {
    const { email, code, password, displayName } = z
      .object({ email: Email, code: Code, password: Password.optional(), displayName: DisplayName.optional() })
      .parse(req.body);
    const s = await auth.verifyEmail(email, code, {
      registrationToken: req.cookies[REGISTRATION_COOKIE],
      password,
      displayName,
      userAgent: req.headers["user-agent"],
    });
    reply.clearCookie(REGISTRATION_COOKIE, cookieOpts);
    return session(reply, s.accountId, s.refreshToken);
  });

  app.post("/auth/login", strict, async (req, reply) => {
    const body = z.object({ email: Email, password: z.string().min(1).max(128) }).parse(req.body);
    const s = await auth.login(body.email, body.password, req.headers["user-agent"]);
    if (s.registrationToken !== undefined) {
      setRegistrationCookie(reply, s.registrationToken);
      throw new AuthError(403, "email_not_verified");
    }
    return session(reply, s.accountId, s.refreshToken);
  });

  app.post("/auth/refresh", { preHandler: requireCsrfHeader }, async (req, reply) => {
    const token = req.cookies[REFRESH_COOKIE];
    if (!token) throw new AuthError(401, "no_refresh");
    try {
      const s = await auth.refresh(token, req.headers["user-agent"]);
      return await session(reply, s.accountId, s.refreshToken);
    } catch (err) {
      clearRefreshCookie(reply);
      throw err;
    }
  });

  app.post("/auth/logout", { preHandler: requireCsrfHeader }, async (req, reply) => {
    const token = req.cookies[REFRESH_COOKIE];
    if (token) await auth.logout(token);
    clearRefreshCookie(reply);
    return reply.code(204).send();
  });

  app.get("/.well-known/jwks.json", async () => ({ keys: [keys.jwk] }));
}
