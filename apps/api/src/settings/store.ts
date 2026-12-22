import type { Queryable } from "../db.js";
import { type DynamicSettings, isSettingKey, parseSetting, SETTING_KEYS } from "./definitions.js";

export interface SettingsEvents {
  changed(changes: { key: string; from: unknown; to: unknown }[]): void;
  /** Баазад буруу нэр эсвэл утга байна: алгасаж, анхдагч утгаар ажиллана. */
  invalid(key: string): void;
  failed(err: unknown): void;
}

/**
 * Баазын `config.settings`-ээс тохиргоог уншиж шинэчилнэ. Дараалал: бааз → env → кодын анхдагч.
 * Бааз түр унавал сүүлийн мэдэгдэж байсан утгаар үргэлжлүүлнэ.
 */
export function createSettings(db: Queryable, service: string, defaults: DynamicSettings, on: SettingsEvents) {
  let current: DynamicSettings = { ...defaults };
  let reported = new Set<string>();
  let failing = false;
  let timer: NodeJS.Timeout | undefined;

  const refresh = async () => {
    let rows: { key: string; value: string }[];
    try {
      rows = (await db.query("SELECT key, value FROM config.settings WHERE service = $1", [service])).rows;
      failing = false;
    } catch (err) {
      if (!failing) on.failed(err); // нэг тасралтад нэг удаа мэдэгдэнэ
      failing = true;
      return;
    }
    const next: Record<string, unknown> = { ...defaults };
    const bad = new Set<string>();
    for (const { key, value } of rows) {
      const parsed = isSettingKey(key) ? parseSetting(key, value) : null;
      if (parsed === null) bad.add(key);
      else next[key] = parsed;
    }
    for (const key of bad) if (!reported.has(key)) on.invalid(key);
    reported = bad;
    const changes = SETTING_KEYS.filter((k) => next[k] !== current[k]).map((k) => ({
      key: k,
      from: current[k],
      to: next[k],
    }));
    current = next as DynamicSettings;
    if (changes.length) on.changed(changes);
  };

  return {
    /** Үргэлж хамгийн сүүлийн утгыг уншина; хувьсагчид хадгалж авахгүй. */
    get current(): Readonly<DynamicSettings> {
      return current;
    },
    refresh,
    start(intervalSec: number) {
      const tick = async () => {
        await refresh();
        timer = setTimeout(tick, intervalSec * 1000).unref();
      };
      timer = setTimeout(tick, intervalSec * 1000).unref();
    },
    stop() {
      clearTimeout(timer);
    },
  };
}

export type Settings = ReturnType<typeof createSettings>;
