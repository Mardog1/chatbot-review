// Тохиргоог restart-гүй өөрчлөх (docs/configuration.md):
//   docker compose exec api node dist/scripts/config.js                      жагсаалт
//   docker compose exec api node dist/scripts/config.js set CHAT_PER_MIN 30
//   docker compose exec api node dist/scripts/config.js reset CHAT_PER_MIN   env-ийн утга руу
//   docker compose exec api node dist/scripts/config.js history
import { loadConfig } from "../config.js";
import { createDb, type Db, withTransaction } from "../db.js";
import { DYNAMIC, isSettingKey, parseSetting, SETTING_KEYS } from "../settings/definitions.js";

const SERVICE = "api";
const BY = process.env.CONFIG_BY ?? "cli";

async function list(db: Db, defaults: Record<string, unknown>) {
  const { rows } = await db.query("SELECT key, value FROM config.settings WHERE service = $1", [SERVICE]);
  const saved = new Map(rows.map((r: { key: string; value: string }) => [r.key, r.value]));
  for (const key of SETTING_KEYS) {
    const value = saved.get(key);
    const source = value === undefined ? "env" : `өөрчилсөн, env-д ${defaults[key]}`;
    console.log(`${key} = ${value ?? defaults[key]}  (${source})\n    ${DYNAMIC.shape[key].description}`);
  }
}

async function change(db: Db, key: string, value: string | null) {
  await withTransaction(db, async (tx) => {
    const old = await tx.query("SELECT value FROM config.settings WHERE service = $1 AND key = $2 FOR UPDATE", [
      SERVICE,
      key,
    ]);
    if (value === null) {
      await tx.query("DELETE FROM config.settings WHERE service = $1 AND key = $2", [SERVICE, key]);
    } else {
      await tx.query(
        `INSERT INTO config.settings (service, key, value, updated_by) VALUES ($1, $2, $3, $4)
         ON CONFLICT (service, key) DO UPDATE SET value = $3, updated_by = $4, updated_at = now()`,
        [SERVICE, key, value, BY],
      );
    }
    await tx.query(
      "INSERT INTO config.settings_history (service, key, old_value, new_value, changed_by) VALUES ($1, $2, $3, $4, $5)",
      [SERVICE, key, old.rows[0]?.value ?? null, value, BY],
    );
  });
}

async function history(db: Db) {
  const { rows } = await db.query(
    "SELECT * FROM config.settings_history WHERE service = $1 ORDER BY id DESC LIMIT 20",
    [SERVICE],
  );
  for (const r of rows) {
    const to = r.new_value ?? "(env)";
    console.log(`${r.changed_at.toISOString()}  ${r.key}: ${r.old_value ?? "(env)"} → ${to}  [${r.changed_by}]`);
  }
}

async function main() {
  const [command = "list", key = "", value] = process.argv.slice(2);
  const config = loadConfig();
  const db = createDb(config.DATABASE_URL);
  try {
    if (command === "list") return await list(db, config);
    if (command === "history") return await history(db);
    if (command !== "set" && command !== "reset")
      throw new Error("Команд: list | set <нэр> <утга> | reset <нэр> | history");
    if (!isSettingKey(key)) throw new Error(`Ийм тохиргоо алга: "${key}". Боломжтой: ${SETTING_KEYS.join(", ")}`);
    if (command === "reset") {
      await change(db, key, null);
      return console.log(
        `${key} → env-ийн утга (${config[key]}). ${config.SETTINGS_REFRESH_SEC} секундын дотор үйлчилнэ.`,
      );
    }
    const parsed = value === undefined ? null : parseSetting(key, value);
    if (parsed === null) throw new Error(`"${value ?? ""}" утга ${key}-д тохирохгүй`);
    await change(db, key, String(parsed));
    console.log(`${key} = ${parsed}. ${config.SETTINGS_REFRESH_SEC} секундын дотор үйлчилнэ.`);
  } finally {
    await db.end();
  }
}

main().catch((e: unknown) => {
  console.error((e as Error).message);
  process.exit(1);
});
