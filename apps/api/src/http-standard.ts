import type { FastifyInstance, FastifyRequest } from "fastify";
import { HttpError } from "./errors.js";

// HTTP стандартын нийтлэг дүрэм (docs/http-api.md): route бүрт давтахгүй, нэг газраас хэрэгжүүлнэ.

/** Бүртгэлтэй зам бүрийн method-ууд: буруу method-д 405 ба `Allow` өгөхөд. */
function trackRoutes(app: FastifyInstance) {
  const routes = new Map<string, { pattern: RegExp; methods: Set<string> }>();
  app.addHook("onRoute", ({ url, method }) => {
    const route = routes.get(url) ?? {
      pattern: new RegExp(`^${url.replace(/[.*+?^$()|[\]\\]/g, "\\$&").replace(/:\w+/g, "[^/]+")}$`),
      methods: new Set<string>(),
    };
    for (const m of [method].flat()) route.methods.add(m);
    routes.set(url, route);
  });
  return (path: string) =>
    [...new Set([...routes.values()].filter((r) => r.pattern.test(path)).flatMap((r) => [...r.methods]))].sort();
}

/** PostgreSQL-ийн text-д NUL (\u0000) хадгалагддаггүй. Рекурсгүй: гүн үүрлэсэн бие stack дүүргэхгүй. */
function hasNul(value: unknown): boolean {
  const queue = [value];
  while (queue.length) {
    const v = queue.pop();
    if (typeof v === "string" && v.includes("\0")) return true;
    if (v && typeof v === "object") for (const item of Object.values(v)) queue.push(item);
  }
  return false;
}

/** Route-уудыг бүртгэхээс ӨМНӨ, rate limit-ийн дараа дуудна. */
export function registerHttpStandard(app: FastifyInstance) {
  // API зөвхөн JSON авна (RFC 9110 15.5.16: бусад төрөлд 415).
  app.removeContentTypeParser("text/plain");

  app.addHook("preValidation", async (req: FastifyRequest) => {
    if (hasNul(req.query) || hasNul(req.body)) throw new HttpError(400, "validation");
  });

  // Анхдагч нь cache-лэхгүй: хувийн өгөгдөл, token CDN эсвэл browser-т үлдэхгүй. Нийтийн route өөрөө зөвшөөрнө.
  app.addHook("onSend", async (_req, reply) => {
    if (!reply.hasHeader("cache-control")) reply.header("cache-control", "no-store");
    if (reply.statusCode === 401) reply.header("www-authenticate", 'Bearer realm="api"');
  });

  const methodsOf = trackRoutes(app);
  // Rate limit-тэй: байхгүй зам хайж скан хийхийг мөн тоолно.
  app.setNotFoundHandler({ preHandler: app.rateLimit() }, async (req, reply) => {
    const allow = methodsOf(req.url.split("?")[0]!);
    if (!allow.length) throw new HttpError(404, "not_found");
    reply.header("allow", allow.join(", "));
    throw new HttpError(405, "method_not_allowed");
  });
}
