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

test("queued route edits keep each registry snapshot with its own incident changes", async () => {
  const state = {}, writes = [];
  const store = createExcelStore(state, null, async body => {
    writes.push(body.data);
    return { data: { version: body.data.version + 1 } };
  });
  await store.load("overview", structuredClone(overview));
  const rename = route => {
    state.routeReg[0].route = route;
    return store.prepareRouteSave([{ id: "1", changes: { route } }]);
  };
  const first = rename("QL.2"), second = rename("QL.3");
  await first();
  await second();
  assert.deepEqual(writes.map(w => [w.version, w.changes.routeReg[0].route, w.incidents[0].changes.route]),
    [[3, "QL.2", "QL.2"], [4, "QL.3", "QL.3"]]);
});

test("two successive changes send only the edited segment and original sheet indices", async () => {
  const state = {}, writes = [];
  const store = createExcelStore(state, null, async body => {
    writes.push(body.data);
    return { data: { version: body.data.version + 1 } };
  });
  const id = crypto.randomUUID();
  await store.load("overview", { ...overview, routeReg: [
    { segmentId: crypto.randomUUID(), route: "QL.1" }, { segmentId: id, route: "QL.2" },
  ] });
  await store.load("sheets", { version: 3, routeMap: {}, regDel: [],
    routeSheets: [{ headerRow: 0, aoa: [["Tên"], ["QL.1"], ["QL.2"]] }] });
  const edit = route => {
    state.routeReg[1].route = route;
    state.routeSheets[0].aoa[2][0] = route;
    return store.prepareRouteSave([]);
  };
  const first = edit("QL.3"), second = edit("QL.4");
  await first();
  await second();
  await store.save();
  assert.deepEqual(writes, ["QL.3", "QL.4"].map((route, i) => ({
    version: 3 + i, changes: {}, incidents: [], segments: [{ segmentId: id, route }],
    sheets: [{ position: 0, extra: {}, rows: { 2: [route] } }],
  })));
});
