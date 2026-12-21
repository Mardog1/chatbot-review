// Шалгах дараалал (decision 0018): автоматаар нэгтгэхэд эргэлзээтэй давхардлыг эзэмшигч харж батална/татгалзана.
// Ажиллуулах:
//   docker compose exec api node dist/scripts/review-merges.js                 (жагсаана, оноогоор)
//   MERGE="<place_id>:<target_id>,..." docker compose exec api node dist/scripts/review-merges.js   (нэгтгэнэ)
//   REJECT="<place_id>:<target_id>,..." docker compose exec api node dist/scripts/review-merges.js  (дахин асуухгүй)
// Нэгтгэхэд: place_id-ийн эх сурвалж, хадгалалт target руу шилжиж, давхар газар устна. Review-тэй газрыг устгахгүй ("kept").
import { join } from "node:path";
import { loadConfig } from "../config.js";
import { createDb, migrate } from "../db.js";
import { createPlacesService } from "../modules/places/service.js";
import { createReviewsService } from "../modules/reviews/service.js";

const pairs = (s: string | undefined) =>
  (s ?? "")
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean)
    .map((x) => x.split(":") as [string, string]);

async function main() {
  const config = loadConfig();
  const db = createDb(config.DATABASE_URL);
  await migrate(db, join(import.meta.dirname, "..", "..", "migrations"));
  const places = createPlacesService(db);
  const reviews = createReviewsService(db, { displayName: async () => null });
  const canRemove = async (id: string) => !(await reviews.stats([id])).has(id);
  const todo = [
    ...pairs(process.env.MERGE).map((p) => [...p, "merge"] as const),
    ...pairs(process.env.REJECT).map((p) => [...p, "reject"] as const),
  ];
  if (todo.length) {
    for (const [placeId, targetId, decision] of todo)
      console.log(`${placeId} → ${targetId}: ${await places.resolveCandidate(placeId, targetId, decision, canRemove)}`);
  } else {
    const list = await places.mergeCandidates({ limit: Number(process.env.LIMIT ?? 100) });
    console.log(`Шалгах давхардал: ${list.length}`);
    for (const c of list)
      console.log(
        `${c.score}\t${c.placeName} [${c.placeSource}]  ~  ${c.targetName} [${c.targetSource}]\t(${c.reasons})\t${c.placeId}:${c.targetId}`,
      );
  }
  await db.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
