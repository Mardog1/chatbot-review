import { z } from "zod";
import { LOG_LEVELS } from "../observability/logger.js";

const int = (min: number, max: number) => z.coerce.number().int().min(min).max(max);
const bool = z.union([z.boolean(), z.enum(["true", "false"])]).transform((v) => v === true || v === "true");

/**
 * Ажиллаж байх үед өөрчилж болох тохиргоо (docs/configuration.md). Анхдагч утга нь env-ээс ирнэ.
 * Нууц утга (түлхүүр, нууц үг), холболтын хаяг энд ОРОХГҮЙ: тэдгээр нь зөвхөн env-д.
 */
export const DYNAMIC = z.object({
  LOG_LEVEL: z.enum(LOG_LEVELS).describe("Log-ийн түвшин"),
  RATE_LIMIT_GLOBAL_PER_MIN: int(10, 100_000).describe("Нэг IP-ээс минутад ирэх хүсэлт"),
  RATE_LIMIT_AUTH_PER_MIN: int(1, 10_000).describe("Нэг IP-ээс минутад нэвтрэх, бүртгүүлэх оролдлого"),
  LOGIN_PER_ACCOUNT_15MIN: int(5, 10_000).describe("Нэг email-ээр 15 минутад нэвтрэх оролдлого (бүх IP-ээс нийлээд)"),
  WRITES_PER_10MIN: int(10, 100_000).describe("Нэг хэрэглэгчийн 10 минутад бараа, review, санал, мэдэгдэл бичих тоо"),
  CHAT_PER_MIN: int(1, 10_000).describe("Нэг хэрэглэгчийн минутад бичих мессеж"),
  CHAT_LLM_PER_DAY: int(0, 100_000).describe("Нэг хэрэглэгчид өдөрт Claude-ээр хариулах тоо"),
  CHAT_LLM_ENABLED: bool.describe("false: chat Claude-гүй, зөвхөн дүрмээр (яаралтай тусламжийн шалгалт хэвээр)"),
  CLAUDE_MODEL: z
    .string()
    .regex(/^claude-[a-z0-9.-]{3,60}$/)
    .describe("Claude-ийн model (төлбөрт нөлөөлнө)"),
  MAP_PROVIDER: z.enum(["osm", "google"]).describe("Газрын зураг (google бол GOOGLE_MAPS_API_KEY хэрэгтэй)"),
});

export type DynamicSettings = z.infer<typeof DYNAMIC>;
export type SettingKey = keyof DynamicSettings;
export const SETTING_KEYS = Object.keys(DYNAMIC.shape) as SettingKey[];

export const isSettingKey = (key: string): key is SettingKey => Object.hasOwn(DYNAMIC.shape, key);

/** Нэг утгыг шалгаж хөрвүүлнэ. Буруу бол null. */
export function parseSetting<K extends SettingKey>(key: K, raw: string): DynamicSettings[K] | null {
  const parsed = DYNAMIC.shape[key].safeParse(raw);
  return parsed.success ? (parsed.data as DynamicSettings[K]) : null;
}
