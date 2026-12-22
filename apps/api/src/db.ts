import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import pg from "pg";

export type Db = pg.Pool;
/** Pool эсвэл transaction доторх холболт: query л хийдэг функцэд. */
export type Queryable = Pick<pg.ClientBase, "query">;

/**
 * Хүсэлтэд хариулах pool-ийн хамгаалалт: чөлөөт холболт, гацсан transaction-ийг хязгааргүй хүлээхгүй
 * (INCIDENTS 2026-12-22). Import script-үүд удаан query-тэй тул хэрэглэхгүй.
 */
export const SERVER_POOL: pg.PoolConfig = {
  connectionTimeoutMillis: 5_000,
  statement_timeout: 15_000,
  idle_in_transaction_session_timeout: 15_000,
};

export function createDb(url: string, opts: pg.PoolConfig = {}): Db {
  return new pg.Pool({ connectionString: url, max: 10, ...opts });
}

/**
 * `fn`-ийг нэг transaction дотор ажиллуулна. Алдаа шидвэл бүгдийг буцаана (ROLLBACK).
 * `fn` дотор зөвхөн `tx`-ээр query хийнэ: `db` нь хоёр дахь холболт авах тул олон хүсэлт зэрэг ирэхэд pool гацна.
 */
export async function withTransaction<T>(db: Db, fn: (tx: Queryable) => Promise<T>): Promise<T> {
  const client = await db.connect();
  // Pool-оос авсан холболт тасрахад (idle_in_transaction timeout, бааз дахин асах) listener байхгүй бол процесс унана.
  let lost: Error | undefined;
  const onLost = (err: Error) => {
    lost = err;
  };
  client.on("error", onLost);
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.off("error", onLost);
    client.release(lost);
  }
}

/** migrations/*.sql файлуудыг дарааллаар нь нэг удаа ажиллуулна. */
export async function migrate(db: Db, dir: string): Promise<string[]> {
  const client = await db.connect();
  try {
    // Том migration, өөр instance-ийн түгжээг хүлээх нь хүсэлтийн хугацаанд (SERVER_POOL) багтахгүй байж болно.
    await client.query("SET statement_timeout = 0");
    // Олон instance зэрэг эхлэхэд давхар migration хийхээс сэргийлнэ.
    await client.query("SELECT pg_advisory_lock(727001)");
    await client.query(
      "CREATE TABLE IF NOT EXISTS public.schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())",
    );
    const done = new Set(
      (await client.query<{ name: string }>("SELECT name FROM public.schema_migrations")).rows.map((r) => r.name),
    );
    const files = (await readdir(dir)).filter((f) => f.endsWith(".sql")).sort();
    const applied: string[] = [];
    for (const file of files) {
      if (done.has(file)) continue;
      const sql = await readFile(join(dir, file), "utf8");
      await client.query("BEGIN");
      try {
        await client.query(sql);
        await client.query("INSERT INTO public.schema_migrations (name) VALUES ($1)", [file]);
        await client.query("COMMIT");
        applied.push(file);
      } catch (err) {
        await client.query("ROLLBACK");
        throw new Error(`Migration ${file} амжилтгүй: ${(err as Error).message}`);
      }
    }
    return applied;
  } finally {
    await client.query("SELECT pg_advisory_unlock(727001)").catch(() => {});
    await client.query("RESET statement_timeout").catch(() => {});
    client.release();
  }
}
