import assert from "node:assert/strict";
import { test } from "node:test";
import { type PostComment, toTree } from "../../web/lib/community.js";
import { matchRank, searchKey } from "../src/modules/places/name-search.js";

test("matchRank: кирилл, латин бичлэг ижил; эхлэл нь дунд хэсгээс түрүүлнэ", () => {
  const rank = (name: string, q: string) => matchRank(searchKey(name), searchKey(q));
  assert.equal(rank("Номин супермаркет", "nomin"), 0);
  assert.equal(rank("Их Номин", "номин"), 1);
  assert.equal(rank("Экономин", "номин"), 2);
  assert.equal(rank("Модерн Номадс", "номин"), null);
  assert.equal(rank("Туршилтын Зоогийн газар", "turshiltiin zogiin"), 0);
  assert.equal(rank("Цэцэрлэг", "ceceg"), null);
  assert.equal(rank("Цэцэг", "ceceg"), 0);
  assert.equal(rank("11-р эмийн сан", "1-r emiin"), 2);
});

test("toTree: хариултыг эцэгт нь, оноогоор эрэмбэлнэ; эцэг нь алга бол дээд түвшинд", () => {
  const c = (id: string, parentId: string | null, score: number) =>
    ({ id, parentId, score, createdAt: `2026-01-01T00:00:0${id}Z` }) as PostComment;
  const tree = toTree([c("1", null, 0), c("2", null, 3), c("3", "1", 0), c("4", "1", 1), c("5", "9", -1)]);
  assert.deepEqual(
    tree.map((n) => [n.id, n.replies.map((r) => r.id)]),
    [
      ["2", []],
      ["1", ["4", "3"]],
      ["5", []],
    ],
  );
});
