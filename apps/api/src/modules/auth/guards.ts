import type { FastifyInstance, FastifyRequest } from "fastify";
import { AuthError } from "./service.js";
import { type KeySet, verifyAccessToken } from "./tokens.js";

declare module "fastify" {
  interface FastifyRequest {
    accountId?: string;
  }
  interface FastifyInstance {
    /** Access token заавал: байхгүй эсвэл буруу бол 401. */
    requireAuth: (req: FastifyRequest) => Promise<void>;
    /** Token зөв бол хэрэглэгчийг таньна, үгүй бол нэргүйгээр үргэлжилнэ (community гэх мэт нээлттэй хуудас). */
    optionalAuth: (req: FastifyRequest) => Promise<void>;
  }
}

/** `app.requireAuth`, `app.optionalAuth` preHandler-уудыг нэмнэ. */
export function registerAuthGuards(app: FastifyInstance, keys: KeySet, issuer: string) {
  const identify = async (req: FastifyRequest): Promise<string | undefined> => {
    const header = req.headers.authorization;
    // Схемийн нэр том, жижиг үсэг ялгахгүй (RFC 9110 11.1).
    const token = header?.match(/^bearer +(\S+)$/i)?.[1];
    return token ? verifyAccessToken(keys, issuer, token).catch(() => undefined) : undefined;
  };
  app.decorate("requireAuth", async (req: FastifyRequest) => {
    req.accountId = await identify(req);
    if (!req.accountId) throw new AuthError(401, "unauthorized");
  });
  app.decorate("optionalAuth", async (req: FastifyRequest) => {
    req.accountId = await identify(req);
  });
}
