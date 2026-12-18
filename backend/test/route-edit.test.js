import test from "node:test";
import assert from "node:assert/strict";
import { saveRouteChanges } from "../src/services/excel.service.js";
import { StateConflict } from "../src/services/shared-state.service.js";
import { InputError } from "../src/utils/errors.js";

const patch = { id: "1", changes: { route: "QL.5" } };
const request = { version: 4, changes: {}, incidents: [patch, { ...patch, id: "2" }] };

test("route edits group matching fields and check the affected count in the revision transaction", async () => {
  const writes = [];
  const tx = {
    excelRevision: { updateMany: async () => ({ count: 1 }) },
    incident: { updateMany: async args => { writes.push(args); return { count: 2 }; } },
  };
  const db = { $transaction: run => run(tx) };
  assert.deepEqual(await saveRouteChanges(db, request), { version: 5 });
  assert.deepEqual(writes, [{ where: { id: { in: ["1", "2"] } }, data: { route: "QL.5" } }]);
  tx.incident.updateMany = async () => ({ count: 1 });
  await assert.rejects(saveRouteChanges(db, request), StateConflict);
  tx.excelRevision.updateMany = async () => ({ count: 0 });
  tx.incident.updateMany = () => assert.fail("stale revision");
  await assert.rejects(saveRouteChanges(db, request), StateConflict);
});

test("reject duplicate ids, invalid coordinates and unrelated incident fields before writing", async () => {
  for (const incidents of [[patch, patch], [{ id: "1", changes: { deaths: 3 } }],
    [{ id: "1", changes: { lng: "x" } }], [{ id: "1", changes: {} }]]) {
    await assert.rejects(saveRouteChanges({}, { ...request, incidents }), InputError);
  }
});
