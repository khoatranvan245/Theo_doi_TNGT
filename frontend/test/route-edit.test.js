import test from "node:test";
import assert from "node:assert/strict";
import { S, connection, excelStore } from "../src/runtime/core/state.js";
import { configureAccess } from "../src/runtime/core/access.js";
import { trackRouteWrite, routeSync, retryRouteWrite } from "../src/runtime/core/feedback.js";
import { toast } from "../src/runtime/core/format.js";
import { regLookup } from "../src/runtime/routes/lookup.js";
import { editRouteRow, saveRouteRow } from "../src/runtime/routes/editor.js";
import { setReg } from "../src/runtime/routes/registry.js";

test("route edit sends only changed fields, preserves positions and skips unchanged saves", async t => {
  const calls = [];
  const inputs = {};
  globalThis.document = { getElementById: id => inputs[id] };
  inputs.toast = { classList: { add() {}, remove() {} } };
  t.after(() => { clearTimeout(toast.h); delete globalThis.document; });
  t.mock.method(globalThis, "fetch", async (_, { body }) => {
    calls.push(JSON.parse(body));
    return { ok: true, json: async () => ({ ok: true, data: { version: calls.length } }) };
  });
  configureAccess({ role: "ADMIN" });
  Object.assign(connection, { connected: true, initializing: false });
  const segment = { route: "QL.1", road: "QL.1", office: "III.1", kmFrom: 0, kmTo: 10, src: "test" };
  await excelStore.load("overview", { version: 0, routeNames: [], periods: [], companies: [],
    routeReg: [{ ...segment, segmentId: crypto.randomUUID() }, { ...segment, segmentId: crypto.randomUUID(), kmFrom: 10, kmTo: 20 }] });
  await excelStore.load("sheets", { version: 0, regDel: [],
    routeMap: { sheet: { name: 0, office: 1, kmStart: 2, kmEnd: 3 } },
    routeSheets: [{ name: "sheet", file: "test", headerRow: 0, aoa: [
      ["name", "office", "start", "end", "note"], ["QL.1", "III.1", 0, 10, ""], ["QL.1", "III.1", 10, 20],
    ] }] });
  S.incidents = [1, 15, 4].map(km => ({ id: String(km), route: "QL.1", office: "III.1", km,
    datetime: "2026-01-01", lat: 16, lng: 108, demo: km === 4 }));
  async function edit(column, value) {
    editRouteRow(0, 1);
    inputs["rr_" + column] = { value };
    await saveRouteRow();
  }
  await edit(0, "QL.1");
  assert.equal(calls.length, 0);
  await edit(4, "note");
  assert.deepEqual(calls[0].data.changes, {});
  assert.deepEqual(Object.keys(calls[0].data.sheets[0].rows), ["1"]);
  assert.equal(calls[0].data.segments, undefined);
  await edit(3, "9");
  assert.equal(calls[1].action, "saveRouteChanges");
  assert.equal(calls[1].data.incidents.length, 0);
  assert.equal(calls[1].data.segments.length, 1);
  assert.equal(S.routeReg[0].kmTo, 9);
  await edit(0, "QL.9");
  assert.equal(calls.length, 3);
  assert.equal(calls[2].action, "saveRouteChanges");
  assert.deepEqual(calls[2].data.changes, {});
  assert.equal(calls[2].data.segments[0].segmentId, calls[1].data.segments[0].segmentId);
  assert.deepEqual(calls[2].data.incidents, [{ id: "1", previous: { route: "QL.1" }, changes: { route: "QL.9" } }]);
  assert.equal(regLookup("QL.9", "III.1", 1), S.routeReg[0]);
  assert.equal(regLookup("QL.1", "III.1", 1), null);
  await setReg(0, "route", "QL.9");
  assert.equal(calls.length, 3);
  await setReg(0, "route", "QL.10");
  assert.equal(regLookup("QL.10", "III.1", 1), S.routeReg[0]);
  assert.deepEqual(calls[3].data.incidents, [{ id: "1", previous: { route: "QL.9" }, changes: { route: "QL.10" } }]);
  Object.assign(S.incidents[0], { lat: 0, lng: 0 });
  await edit(0, "QL14");
  const [patch] = calls[4].data.incidents;
  assert.equal(patch.id, "1");
  assert.equal(patch.changes.route, "QL14");
  assert.ok(patch.changes.lat && patch.changes.lng);
});

test("transient errors pause later route writes until retry and keep the pending count", async () => {
  const order = [];
  const first = trackRouteWrite(async () => {
    order.push(1);
    if (order.length === 1) throw new Error("offline");
  });
  const next = trackRouteWrite(async () => { order.push(2); });
  const done = first().then(next);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(routeSync.getSnapshot().pending, 2);
  assert.equal(routeSync.getSnapshot().error, "offline");
  assert.deepEqual(order, [1]);
  retryRouteWrite();
  await done;
  assert.deepEqual(order, [1, 1, 2]);
  assert.equal(routeSync.getSnapshot().pending, 0);
});

test("a conflict leaves an explicit reload warning and never retries automatically", async () => {
  let attempts = 0;
  const write = trackRouteWrite(async () => {
    if (++attempts === 1) throw Object.assign(new Error("stale"), { status: 409 });
  });
  const done = write();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(attempts, 1);
  assert.equal(routeSync.getSnapshot().conflict, true);
  retryRouteWrite();
  await done;
});
