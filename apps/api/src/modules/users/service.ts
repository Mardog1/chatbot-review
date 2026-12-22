import type { Db } from "../../db.js";
import type { UserProfiles } from "../auth/service.js";

export function createUsersService(db: Db): UserProfiles & {
  getMe(accountId: string): Promise<{ id: string; displayName: string } | null>;
} {
  return {
    async setProfile(accountId, displayName) {
      await db.query(
        "INSERT INTO users.profiles (account_id, display_name) VALUES ($1, $2) ON CONFLICT (account_id) DO UPDATE SET display_name = EXCLUDED.display_name",
        [accountId, displayName],
      );
    },
    async getMe(accountId) {
      const r = await db.query<{ account_id: string; display_name: string }>(
        "SELECT account_id, display_name FROM users.profiles WHERE account_id = $1",
        [accountId],
      );
      const row = r.rows[0];
      return row ? { id: row.account_id, displayName: row.display_name } : null;
    },
  };
}

export type UsersService = ReturnType<typeof createUsersService>;
