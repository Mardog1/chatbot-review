import { z } from "zod";
import { DYNAMIC } from "./settings/definitions.js";

const Env = z.object({
  PORT: z.coerce.number().default(4000),
  DATABASE_URL: z.string().min(1),
  REDIS_URL: z.string().min(1),
  SMTP_HOST: z.string().default("localhost"),
  SMTP_PORT: z.coerce.number().default(1025),
  MAIL_FROM: z.string().default("ChatBot <no-reply@localhost>"),
  // PEM. Хоосон бол эхлэх үед түр түлхүүр үүсгэнэ (зөвхөн local/dev).
  JWT_PRIVATE_KEY: z.string().optional(),
  JWT_ISSUER: z.string().default("chatbot-review"),
  ACCESS_TOKEN_TTL_SEC: z.coerce.number().default(15 * 60),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().default(30),
  OTP_PEPPER: z.string().min(16),
  COOKIE_SECURE: z
    .enum(["true", "false"])
    .default("true")
    .transform((v) => v === "true"),
  // Log, metric (docs/logging.md).
  APP_ENV: z.string().default("local"),
  APP_VERSION: z.string().default("dev"),
  METRICS_PORT: z.coerce.number().default(9464),
  // Restart-гүй өөрчилж болох тохиргооны анхдагч утга (docs/configuration.md). Баазаас хэдэн секунд тутамд шалгах:
  SETTINGS_REFRESH_SEC: z.coerce.number().min(1).default(10),
  RATE_LIMIT_GLOBAL_PER_MIN: DYNAMIC.shape.RATE_LIMIT_GLOBAL_PER_MIN.default(120),
  RATE_LIMIT_AUTH_PER_MIN: DYNAMIC.shape.RATE_LIMIT_AUTH_PER_MIN.default(10),
  LOG_LEVEL: DYNAMIC.shape.LOG_LEVEL.default("info"),
  // Chat. ANTHROPIC_API_KEY хоосон бол Claude-гүйгээр (Gate + дүрэм) ажиллана.
  ANTHROPIC_API_KEY: z.string().optional(),
  CLAUDE_MODEL: DYNAMIC.shape.CLAUDE_MODEL.default("claude-haiku-5-5"),
  CHAT_LLM_ENABLED: DYNAMIC.shape.CHAT_LLM_ENABLED.default(true),
  CHAT_PER_MIN: DYNAMIC.shape.CHAT_PER_MIN.default(20),
  CHAT_LLM_PER_DAY: DYNAMIC.shape.CHAT_LLM_PER_DAY.default(100),
  // Газрын зураг: osm (анхдагч, MapLibre + OpenFreeMap, key/төлбөргүй) эсвэл google (key + billing).
  MAP_PROVIDER: DYNAMIC.shape.MAP_PROVIDER.default("osm"),
  // Газрын зураг: Google Maps JavaScript API browser key (HTTP referrer-ээр хязгаарласан). Хоосон бол зураггүй, холбоосоор ажиллана.
  GOOGLE_MAPS_API_KEY: z.string().optional(),
  GOOGLE_MAPS_MAP_ID: z.string().default("DEMO_MAP_ID"),
  // Зөвхөн E2E тестэд: /dev/places endpoint-ийг нээнэ.
  E2E_SEED: z
    .enum(["true", "false"])
    .default("false")
    .transform((v) => v === "true"),
});

export type Config = z.infer<typeof Env>;

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const parsed = Env.safeParse(env);
  if (!parsed.success) {
    // Нууц утгыг лог руу гаргахгүйн тулд зөвхөн талбарын нэрийг хэвлэнэ.
    const fields = parsed.error.issues.map((i) => i.path.join(".")).join(", ");
    throw new Error(`Тохиргооны алдаа: ${fields}`);
  }
  return parsed.data;
}
