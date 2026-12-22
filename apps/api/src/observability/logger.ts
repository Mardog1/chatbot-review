import { AsyncLocalStorage } from "node:async_hooks";
import type { LoggerOptions } from "pino";
import { scrub, serializeError } from "./scrub.js";

// Бүх service-ийн log-ийн стандарт (docs/logging.md). Мөр бүр нэг JSON:
//   time, level, service, env, version, event, msg, (request_id), + event-ийн талбарууд (snake_case)

export const LOG_LEVELS = ["fatal", "error", "warn", "info", "debug", "trace"] as const;

/** Одоо боловсруулж буй хүсэлт: доторх бүх log мөрд `request_id` автоматаар орно. */
export const requestContext = new AsyncLocalStorage<{ request_id: string }>();

export interface LogIdentity {
  service: string;
  env: string;
  version: string;
}

export function loggerOptions(id: LogIdentity, level: string): LoggerOptions {
  return {
    level,
    base: { ...id },
    messageKey: "msg",
    timestamp: () => `,"time":"${new Date().toISOString()}"`,
    serializers: {
      err: serializeError,
      // Fastify-ийн анхдагч нь URL (query-тэй), IP бичдэг.
      req: (req: { method?: string; routeOptions?: { url?: string } }) => ({
        method: req.method,
        route: req.routeOptions?.url,
      }),
      res: (res: { statusCode?: number }) => ({ status: res.statusCode }),
    },
    mixin: () => ({ ...requestContext.getStore() }),
    formatters: {
      level: (label) => ({ level: label }),
      // `event`-гүй мөр (сангуудын өөрийн log) мөн стандартад багтана.
      log: (fields) => {
        const out: Record<string, unknown> = { event: "app.message" };
        for (const [k, v] of Object.entries(fields)) out[k] = typeof v === "string" ? scrub(v) : v;
        return out;
      },
    },
    hooks: {
      // `log.error(err)` үед pino алдааны текстийг msg болгодог; хувийн мэдээлэл агуулж болзошгүй тул шүүнэ.
      logMethod(args, method) {
        const [first, ...rest] = args as unknown[];
        const obj = first instanceof Error ? { err: first } : first;
        if (typeof obj === "string") return method.apply(this, [scrub(obj), ...rest] as unknown as typeof args);
        const msg = typeof rest[0] === "string" ? scrub(rest[0]) : "";
        return method.apply(this, [obj, msg, ...rest.slice(1)] as unknown as typeof args);
      },
    },
  };
}
