import assert from "node:assert/strict";
import { test } from "node:test";
import type { PlaceInput } from "../src/modules/places/service.js";
import { planMerges } from "../src/scripts/import-branches.js";

// Нэг газарт нэг салбар, ойр нь түрүүлнэ (PC DRY_RUN: "Ази Тауэр", "Кристал Од" хоёул нэг газарт нийлж байв).
test("planMerges: нэг газарт нэг салбар, ойр нь түрүүлнэ; үлдсэн ойрын мөр давхардал гэж шалгуулна", async () => {
  const opts: Record<string, { known: string | null; options: { id: string; dist: number }[] }> = {
    tower: {
      known: null,
      options: [
        { id: "E", dist: 30 },
        { id: "D", dist: 40 },
      ],
    },
    crystal: { known: null, options: [{ id: "E", dist: 5 }] },
    old: { known: "K", options: [] },
    lonely: { known: null, options: [{ id: "K", dist: 10 }] },
  };
  const rows = Object.keys(opts).map((sourceId) => ({ sourceId }) as PlaceInput);
  const plan = await planMerges({ mergeOptions: async (r: PlaceInput) => opts[r.sourceId]! }, rows);
  assert.deepEqual(plan.targets, ["D", "E", undefined, null]);
  assert.deepEqual(plan.known, [false, false, true, false]);
  assert.deepEqual(plan.dupes, []);

  const two = await planMerges(
    {
      mergeOptions: async () => ({
        known: null,
        options: [
          { id: "A", dist: 2 },
          { id: "B", dist: 4 },
        ],
      }),
    },
    [{ sourceId: "x" } as PlaceInput],
  );
  assert.deepEqual(two.targets, ["A"]);
  assert.deepEqual(two.dupes, [{ placeId: "B", targetId: "A", dist: 4 }]);
});
