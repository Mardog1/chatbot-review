// Хаагдсан / баталгаагүй газрыг дохионоос тооцно (decision 0021). Газрыг устгахгүй, зөвхөн status тавина.
// Ажиллуулах (import-ийн дараа):
//   docker compose exec api node dist/scripts/check-status.js              (урьдчилан харах: дохио бүрийн тоо, жишээ)
//   STATUS=apply docker compose exec api node dist/scripts/check-status.js (хадгална: likely_closed/closed нуугдана)
// Буцаах: дүрмийг засаад дахин apply хийнэ, эсвэл
//   UPDATE places.places SET status = 'open', status_reason = NULL WHERE status_reason = '<дохио>';
import { join } from "node:path";
import { loadConfig } from "../config.js";
import { createDb, migrate } from "../db.js";
import { createPlaceStatusService } from "../modules/places/status-service.js";
import { createReviewsService } from "../modules/reviews/service.js";

async function main() {
  const apply = process.env.STATUS === "apply";
  const sample = Number(process.env.SAMPLE ?? 8);
  const config = loadConfig();
  const db = createDb(config.DATABASE_URL);
  await migrate(db, join(import.meta.dirname, "..", "..", "migrations"));
  const reviews = createReviewsService(db, { displayName: async () => null });
  const status = createPlaceStatusService(db, { lastReviewAt: reviews.lastReviewAt });
  const res = await status.refresh({ apply });
  const total = Object.values(res.counts).reduce((a, b) => a + b, 0);
  console.log(`Шалгасан газар: ${total}`);
  for (const [k, n] of Object.entries(res.counts).sort((a, b) => b[1] - a[1])) console.log(`  ${k}\t${n}`);
  console.log("Баталгаатай дохио (decision 0028):");
  for (const [k, n] of Object.entries(res.verified).sort((a, b) => b[1] - a[1])) console.log(`  ${k}\t${n}`);
  console.log(`Төлөв өөрчлөгдөх: ${res.changes.length}${apply ? " (хадгалсан)" : " (STATUS=apply-аар хадгална)"}`);
  const byReason = new Map<string, string[]>();
  for (const c of res.changes) {
    const key = `${c.from} → ${c.to} (${c.reason})`;
    const list = byReason.get(key) ?? [];
    list.push(c.name);
    byReason.set(key, list);
  }
  for (const [k, names] of byReason) {
    console.log(`${k}: ${names.length}`);
    for (const n of names.slice(0, sample)) console.log(`    ${n}`);
  }
  // Баталгаатай дохио (decision 0028): apply үед verified_at-ийг бичнэ, status өөрчлөгдөхгүй байсан ч.
  const save = apply ? " (хадгалсан)" : " (STATUS=apply-аар хадгална)";
  console.log(`Баталгаатай дохио өөрчлөгдөх: ${res.verifiedChanges.length}${save}`);
  const byVerified = new Map<string, string[]>();
  for (const c of res.verifiedChanges) {
    const key = c.reason ?? "none (баталгаа алдсан)";
    byVerified.set(key, [...(byVerified.get(key) ?? []), c.name]);
  }
  for (const [k, names] of byVerified) {
    console.log(`→ ${k}: ${names.length}`);
    for (const n of names.slice(0, sample)) console.log(`    ${n}`);
  }
  await db.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
