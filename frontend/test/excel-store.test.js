import test from "node:test";
import assert from "node:assert/strict";
import { createExcelStore } from "../src/runtime/excel/excelStore.js";

const overview = {
  version: 3, companies: [], routeReg: [{ route: "QL.1" }],
  periods: [{ start: "2026-01-01", label: "Tháng 1" }], routeNames: ["QL.1"],
};

test("bootstrap provides a versioned overview without a second request", async () => {
  const state = {};
  const store = createExcelStore(state, () => assert.fail("unexpected read"), () => assert.fail("unexpected write"));
  await store.load("overview", structuredClone(overview));
  await store.load("overview");
  assert.deepEqual(state.routeReg, overview.routeReg);
  assert.deepEqual(store.routeNames(), overview.routeNames);
  assert.equal(store.has("sheets"), false);
  await store.save();
});

test("overview never posts partial reports or unloaded sheets; an edit sends one collection", async () => {
  const calls = [], writes = [], state = {};
  const store = createExcelStore(state, async (_, scope) => {
    calls.push(scope);
    return scope === "overview" ? structuredClone(overview)
      : { version: 4, routeSheets: [{ aoa: [["QL.1"]] }], routeMap: {}, regDel: [] };
  }, async body => {
    writes.push(body);
    return { data: { version: 4 } };
  });
  await store.load("overview");
  assert.deepEqual(calls, ["overview"]);
  state.routeReg[0].office = "III.1";
  await store.save();
  await Promise.all([store.load("sheets"), store.load("sheets")]);
  await store.save();
  assert.deepEqual(calls, ["overview", "sheets"]);
  assert.deepEqual(writes, [{
    action: "saveExcelData", data: { version: 3, changes: { routeReg: state.routeReg } },
  }]);
});

test("a failed read can be retried and a mismatched version cannot overwrite local data", async () => {
  let attempts = 0;
  const state = {};
  const store = createExcelStore(state, async (_, scope) => {
    if (scope === "overview") return structuredClone(overview);
    return { version: ++attempts === 1 ? 4 : 3, reports: [{ key: "report" }] };
  });
  await store.load("overview");
  await assert.rejects(store.load("reports"), /đã thay đổi/);
  assert.deepEqual(state.reports, overview.periods);
  await store.load("reports");
  assert.deepEqual(state.reports, [{ key: "report" }]);
});
