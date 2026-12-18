import assert from "node:assert/strict";
import test from "node:test";
import {
  incidentData,
  incidentList,
  responseIncident,
  clearIncidents,
  saveIncidentList,
} from "../src/services/incident.service.js";
import { excelImportData, importExcel } from "../src/services/excel.service.js";

test("incident service retains defaults and validates numeric and night fields", () => {
  const incident = incidentData({ id: "  incident-1  ", deaths: "1" });
  assert.equal(incident.id, "incident-1");
  assert.equal(incident.deaths, 1);
  assert.equal(incident.night, null);
  assert.equal(responseIncident(incident).night, "");
  assert.throws(() => incidentData({ id: "incident-2", deaths: 1.5 }), /số nguyên/);
  assert.throws(() => incidentData({ id: "incident-3", night: 2 }), /night/);
  assert.throws(
    () => incidentList([{ id: "duplicate" }, { id: "duplicate" }]),
    /bị lặp/,
  );
});

test("clearing incidents deletes every row from the incident table", async () => {
  let deleteManyArgs;
  const prisma = {
    incident: {
      deleteMany: async (...args) => {
        deleteManyArgs = args;
        return { count: 3 };
      },
    },
  };

  const result = await clearIncidents(prisma);

  assert.deepEqual(deleteManyArgs, []);
  assert.deepEqual(result, { count: 3 });
});

test("bulk imports skip duplicates in PostgreSQL and log the actual insert count", async () => {
  let logged;
  const transaction = {
    incident: {
      createMany: async ({ data, skipDuplicates }) => {
        assert.equal(skipDuplicates, true);
        assert.deepEqual(data.map(row => row.id), ["existing", "new"]);
        return { count: 1 };
      },
    },
    excelRevision: { findUniqueOrThrow: async () => ({ version: 3 }) },
    excelImport: { create: async ({ data }) => { logged = data; } },
  };
  const prisma = {
    $transaction: async (operation) => operation(transaction),
  };

  await saveIncidentList(prisma, "bulk", [
    { id: "existing", narrative: "must not overwrite" },
    { id: "new", narrative: "new incident" },
  ], { files: ["test.xlsx"], userId: "employee" });
  assert.equal(logged.incidentCount, 1);
});

test("Excel imports validate before writing and reject stale workbooks", async () => {
  let transactions = 0;
  const prisma = {
    $transaction: async operation => {
      transactions++;
      return operation({ excelRevision: { updateMany: async () => ({ count: 0 }) } });
    },
  };
  const excelData = { version: 1, changes: { reports: [{ key: "report" }] } };
  const row = { id: "incident-1" };
  await assert.rejects(importExcel(prisma, { incidents: [row, row], excelData }), /bị lặp/);
  await assert.rejects(importExcel(prisma, { incidents: [], excelData: {
    version: 1, changes: { routeReg: [{}] },
  } }), /tên tuyến/);
  assert.equal(transactions, 0);
  await assert.rejects(importExcel(prisma, { incidents: [row], excelData }), /đã thay đổi/);
  assert.equal(transactions, 1);
});

test("Excel service supplies empty defaults and validates persisted data shape", () => {
  assert.deepEqual(excelImportData({}), {
    routeSheets: [],
    routeReg: [],
    regDel: [],
    reports: [],
    companies: [],
    routeMap: {},
  });
  assert.throws(() => excelImportData({ reports: {} }), /reports/);
  assert.throws(() => excelImportData({ routeMap: [] }), /routeMap/);
});
