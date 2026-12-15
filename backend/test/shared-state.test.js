import test from "node:test";
import assert from "node:assert/strict";
import { getSharedState, saveSharedState, StateConflict } from "../src/services/shared-state.service.js";
import { InputError } from "../src/utils/errors.js";

test("shared settings exclude the old API URL and use a separate row from Excel", async () => {
  const created = [];
  const prisma = { $transaction: run => run({
    excelImportState: { create: async ({data}) => created.push(data) },
  }) };
  const value = { cfg: { months: 6 }, place: "Đà Nẵng", gsUrl: "obsolete" };
  const result = await saveSharedState(prisma, {settings: {version: 0, value}});
  assert.deepEqual(result, {settings: 1});
  assert.deepEqual(created, [{id: "settings", data: {
    version: 1, value: {cfg: {months: 6}, place: "Đà Nẵng"},
  }}]);
});

test("malformed shared state cannot reach the database", async () => {
  for (const data of [
    {primary: {version: 0, value: []}},
    {settings: {version: 1, value: {cfg: {months: -2}}}},
    {handling: {version: 0, value: [{route: 'QL1'}]}},
    {handling: {version: -1, value: []}},
  ]) await assert.rejects(saveSharedState({}, data), InputError);
});

test("stale updates and concurrent first writes are rejected", async () => {
  const prisma = { $transaction: run => run({
    excelImportState: {
      create: async () => { throw Object.assign(new Error(), {code: "P2002"}); },
      updateMany: async ({where}) => {
        assert.deepEqual(where, {id: "handling", data: {path: ["version"], equals: 2}});
        return {count: 0};
      },
    },
  }) };
  for (const version of [0, 2]) {
    await assert.rejects(saveSharedState(prisma, {handling: {version, value: []}}), StateConflict);
  }
});

test("private notes and internal steps are only returned to administrators", async () => {
  const item = {route: "QL1", status: "Chưa xử lý", steps: {s1: true}, note: "Ghi chú"};
  const prisma = {excelImportState: {findMany: async () => [
    {id: "handling", data: {version: 1, value: [item]}},
  ]}};
  const visible = (await getSharedState(prisma, false)).handling.value[0];
  assert.equal(visible.status, item.status);
  assert.ok(!("steps" in visible) && !("note" in visible));
  assert.deepEqual((await getSharedState(prisma, true)).handling.value, [item]);
});
