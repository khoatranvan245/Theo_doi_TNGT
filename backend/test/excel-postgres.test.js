import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { migrate } from "../test-support/migrate.js";
import { PrismaClient } from "@prisma/client";
import { getExcelData, importExcel, saveExcelData, saveRouteChanges } from "../src/services/excel.service.js";
import { saveIncidentList } from "../src/services/incident.service.js";

const url = process.env.TEST_DATABASE_URL;

test("PostgreSQL migrates primary, preserves other keys and rolls back conflicting imports", {
  skip: !url && "Set TEST_DATABASE_URL to an isolated PostgreSQL database",
}, async () => {
  const schema = "test_excel_" + randomUUID().replaceAll("-", "");
  const target = new URL(url);
  target.searchParams.set("schema", schema);
  const db = new PrismaClient({ datasourceUrl: target.href });
  const legacy = {
    routeReg: [{ route: "QL.1", office: "III.1", kmFrom: 1, kmTo: null, label: "Đoạn A" },
      { route: "QL.1", kmFrom: 2, kmTo: 3, main: false }],
    companies: [{ short: "BOT", segs: [{ road: "QL.1", from: 1, to: 2 }] }],
    reports: [{ key: "r1", start: "2026-01-01", label: "Kỳ 1", deaths: 0, merge: { add: 3 } }],
    routeSheets: [{ key: "a::b", name: "b", file: "a", headerRow: 0, aoa: [["Tên"], ["QL.1"]] }],
    routeMap: { "a::b": { name: "0" } }, regDel: ["deleted"],
  };
  try {
    await db.$executeRawUnsafe('CREATE SCHEMA "' + schema + '"');
    await migrate(db, "20261201092700_init");
    await migrate(db, "20261201101800_excel_import_state");
    await db.excelImportState.createMany({ data: [
      { id: "primary", data: legacy }, { id: "settings", data: { version: 5 } },
      { id: "handling", data: { version: 2 } },
    ] });
    await migrate(db, "20261216160000_normalize_excel");
    await migrate(db, "20261218090000_route_segment_id");
    const initial = await getExcelData(db);
    const ids = initial.routeReg.map(r => r.segmentId);
    assert.ok(ids[0] && ids[1] && ids[0] !== ids[1]);
    const migrated = legacy.routeReg.map((r, i) => ({ ...r, segmentId: ids[i] }));
    assert.deepEqual(initial, { ...legacy, routeReg: migrated, version: 0 });
    assert.equal(await db.route.count(), 1);
    const overview = await getExcelData(db, "overview");
    assert.deepEqual(overview.routeReg, migrated);
    assert.deepEqual(overview.companies, legacy.companies);
    assert.deepEqual(overview.periods, [{ start: "2026-01-01", label: "Kỳ 1" }]);
    assert.deepEqual(overview.routeNames, ["QL.1"]);
    assert.equal(overview.routeSheets, undefined);
    assert.equal(overview.reports, undefined);
    const update = { version: 0, changes: { routeReg: [{ route: "QL.2" }] } };
    const results = await Promise.allSettled([saveExcelData(db, update), saveExcelData(db, update)]);
    assert.equal(results.filter(r => r.status === "fulfilled").length, 1);
    assert.equal(results.find(r => r.status === "rejected").reason.constructor.name, "StateConflict");
    assert.deepEqual((await getExcelData(db, "sheets")).routeSheets, legacy.routeSheets);
    await saveIncidentList(db, "bulk", [{ id: "existing" }], { files: ["employee.xlsx"], userId: "employee" });
    await saveIncidentList(db, "bulk", [{ id: "existing", route: "Other" }]);
    assert.equal((await db.incident.findUnique({ where: { id: "existing" } })).route, "");
    const upload = {
      files: ["report.xlsx"], incidents: [{ id: "existing" }],
      excelData: { version: 1, changes: { reports: [] } },
    };
    await assert.rejects(importExcel(db, upload, "admin"), { code: "P2002" });
    assert.deepEqual(await getExcelData(db, "reports"), { version: 1, reports: legacy.reports });
    await importExcel(db, { ...upload, incidents: [{ id: "new" }] }, "admin");
    assert.equal(await db.incident.count(), 2);
    assert.equal(await db.excelImport.count(), 2);
    assert.equal(await db.excelImportState.count(), 3);
    assert.deepEqual((await db.excelImportState.findUnique({ where: { id: "primary" } })).data, legacy);

    const rows = [["Tên"], ["QL.1"], [""], [0, false]];
    const padded = [...rows, ...Array.from({ length: 6236 }, () => ["", null])];
    await db.excelSheet.update({ where: { position: 0 }, data: { aoa: padded } });
    await migrate(db, "20261216170000_compact_route_sheets");
    const compact = await getExcelData(db, "sheets");
    assert.deepEqual(compact, {
      version: 3, routeMap: legacy.routeMap, regDel: legacy.regDel,
      routeSheets: [{ ...legacy.routeSheets[0], aoa: rows }],
    });
    await saveExcelData(db, { version: 3, changes: {
      routeSheets: [{ aoa: padded }, { aoa: [[], [""]] }, { aoa: [[false], [""]] }],
    } });
    assert.deepEqual((await getExcelData(db, "sheets")).routeSheets,
      [{ aoa: rows }, { aoa: [] }, { aoa: [[false]] }]);
    const edit = {
      version: 4, changes: { routeReg: [{ route: "QL.3" }] },
      incidents: [{ id: "existing", changes: { route: "QL.3" } }],
    };
    await assert.rejects(saveRouteChanges(db, {
      ...edit, incidents: [...edit.incidents, { id: "missing", changes: { office: "III.1" } }],
    }), err => err.constructor.name === "StateConflict");
    assert.equal((await getExcelData(db, "overview")).routeReg[0].route, "QL.2");
    assert.equal((await db.incident.findUnique({ where: { id: "existing" } })).route, "");
    await saveRouteChanges(db, edit);
    assert.equal((await getExcelData(db, "overview")).routeReg[0].route, "QL.3");
    assert.equal((await db.incident.findUnique({ where: { id: "existing" } })).route, "QL.3");
    assert.equal((await db.incident.findUnique({ where: { id: "new" } })).route, "");
    const [segment] = (await getExcelData(db, "overview")).routeReg;
    const delta = {
      version: 5, changes: {},
      segments: [{ ...segment, route: "QL.4", kmFrom: 5 }],
      sheets: [{ position: 0, rows: { 1: ["QL.4", 5] }, extra: { merged: true } }],
      incidents: [{ id: "existing", changes: { route: "QL.4" }, previous: { route: "QL.3" } }],
    };
    await assert.rejects(saveRouteChanges(db, { ...delta, incidents: [
      { ...delta.incidents[0], previous: { route: "stale" } },
    ] }), err => err.constructor.name === "StateConflict");
    assert.deepEqual((await getExcelData(db, "sheets")).routeSheets[0], { aoa: rows });
    assert.deepEqual((await getExcelData(db, "overview")).routeReg, [segment]);
    await saveRouteChanges(db, delta);
    assert.deepEqual((await getExcelData(db, "overview")).routeReg, delta.segments);
    assert.deepEqual((await getExcelData(db, "sheets")).routeSheets[0],
      { aoa: [rows[0], ["QL.4", 5], ...rows.slice(2)], merged: true });
    await assert.rejects(saveRouteChanges(db, delta), err => err.constructor.name === "StateConflict");
    await saveRouteChanges(db, { version: 6, changes: {}, incidents: [],
      sheets: [{ position: 0, rows: { 1: ["QL.5"], 3: ["QL.6"] }, extra: {} }] });
    assert.deepEqual((await getExcelData(db, "sheets")).routeSheets[0].aoa,
      [rows[0], ["QL.5"], rows[2], ["QL.6"]]);
  } finally {
    await db.$executeRawUnsafe('DROP SCHEMA IF EXISTS "' + schema + '" CASCADE');
    await db.$disconnect();
  }
});
