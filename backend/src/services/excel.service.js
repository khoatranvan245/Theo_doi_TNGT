import { isDeepStrictEqual } from "node:util";
import { InputError } from "../utils/errors.js";
import { incidentList } from "./incident.service.js";
import { StateConflict } from "./shared-state.service.js";

// Position preserves the order of sheets, segments and reports in older backups.
const tables = {
  routeReg: ["routeSegment", "route road office kmFrom kmTo len mgmt project"],
  routeSheets: ["excelSheet", "key name file office headerRow aoa"],
  companies: ["company", "office short name"],
  reports: ["monthlyReport", "key office start end label file sheet deaths injured"],
  regDel: ["deletedRoute"],
  routeMap: ["excelColumnMapping"],
};
const keys = Object.keys(tables);
const object = v => v !== null && typeof v === "object" && !Array.isArray(v);

// Formatted Excel templates can extend thousands of rows beyond the data.
// Keep internal gaps so headerRow and references to individual rows stay valid.
function compactRows(rows) {
  if (!Array.isArray(rows) || !rows.every(Array.isArray)) throw new InputError("Dữ liệu dòng sheet không hợp lệ");
  const last = rows.findLastIndex(row => row.some(cell => cell != null && cell !== ""));
  return rows.slice(0, last + 1);
}

function encode(key, item, position) {
  if (key === "regDel") {
    if (typeof item !== "string") throw new InputError("Khóa tuyến đã xóa không hợp lệ");
    return { position, key: item };
  }
  if (!object(item)) throw new InputError("Dòng Excel không hợp lệ: " + key);
  if (key === "routeReg" && typeof item.route !== "string") throw new InputError("Thiếu tên tuyến");
  const extra = { ...item };
  const row = { position, extra };
  if (key === "routeReg" && item.segmentId !== undefined) {
    if (typeof item.segmentId !== "string" ||
        !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(item.segmentId))
      throw new InputError("ID đoạn tuyến không hợp lệ");
    row.segmentId = item.segmentId;
    delete extra.segmentId;
  }
  for (const name of tables[key][1].split(" ")) {
    const value = item[name];
    if (value != null && name !== "aoa") {
      const valid = ["kmFrom", "kmTo", "len"].includes(name) ? Number.isFinite(value)
        : ["deaths", "injured", "headerRow"].includes(name) ? Number.isSafeInteger(value)
        : typeof value === "string";
      if (!valid) throw new InputError("Giá trị Excel không hợp lệ: " + key + "." + name);
    }
    row[name] = name === "aoa" ? compactRows(value) : value ?? null;
    if (value != null) delete extra[name];
  }
  return row;
}

function decode({ position, extra, ...columns }) {
  return { ...extra, ...Object.fromEntries(Object.entries(columns).filter(([, v]) => v !== null)) };
}

export function excelImportData(input) {
  if (!object(input)) throw new InputError("Dữ liệu Excel không hợp lệ");
  const data = {};
  for (const key of keys) {
    const value = input[key] ?? (key === "routeMap" ? {} : []);
    if (key === "routeMap" ? !object(value) : !Array.isArray(value)) {
      throw new InputError("Trường Excel không hợp lệ: " + key);
    }
    data[key] = value;
  }
  return data;
}

async function readCollection(tx, key) {
  if (key === "routeMap") {
    const rows = await tx.excelColumnMapping.findMany();
    return Object.fromEntries(rows.map(r => [r.key, r.columns]));
  }
  const rows = await tx[tables[key][0]].findMany({ orderBy: { position: "asc" } });
  return key === "regDel" ? rows.map(r => r.key) : rows.map(decode);
}

// A single snapshot for filters and the revision, without the workbook cells.
async function readOverview(prisma) {
  const [result] = await prisma.$queryRaw`
    SELECT version,
      COALESCE((SELECT json_agg(r ORDER BY position) FROM "RouteSegment" r), '[]') AS "routeReg",
      COALESCE((SELECT json_agg(c ORDER BY position) FROM "Company" c), '[]') AS companies,
      COALESCE((SELECT json_agg(json_build_object('start', start, 'label', label) ORDER BY position)
                FROM "MonthlyReport"), '[]') AS periods,
      ARRAY(
        SELECT DISTINCT btrim(cell ->> (m.columns->>'name')::int)
        FROM "ExcelSheet" s
        JOIN "ExcelColumnMapping" m ON m.key = COALESCE(NULLIF(s.key, ''), s.name)
        CROSS JOIN LATERAL jsonb_array_elements(s.aoa) WITH ORDINALITY AS cells(cell, n)
        WHERE m.columns->>'name' ~ '^[0-9]{1,6}$' AND n > COALESCE(s."headerRow", 0) + 1
      ) AS "routeNames"
    FROM "ExcelRevision" WHERE id = 1
  `;
  if (!result) throw new InputError("Cần chạy migration dữ liệu Excel trên máy chủ");
  return {
    ...result, routeReg: result.routeReg.map(decode), companies: result.companies.map(decode),
    routeNames: result.routeNames.filter(Boolean),
  };
}

// One statement gives all three collections the same snapshot as the revision.
async function readSheets(prisma) {
  const [result] = await prisma.$queryRaw`
    SELECT version,
      COALESCE((SELECT jsonb_agg(to_jsonb(s) ORDER BY position) FROM "ExcelSheet" s), '[]') AS sheets,
      COALESCE((SELECT jsonb_object_agg(key, columns) FROM "ExcelColumnMapping"), '{}') AS "routeMap",
      COALESCE((SELECT jsonb_agg(key ORDER BY position) FROM "DeletedRoute"), '[]') AS "regDel"
    FROM "ExcelRevision" WHERE id = 1
  `;
  if (!result) throw new InputError("Cần chạy migration dữ liệu Excel trên máy chủ");
  const { sheets, ...data } = result;
  return { ...data, routeSheets: sheets.map(decode) };
}

export async function getExcelData(prisma, scope = "all") {
  if (scope === "sheets") return readSheets(prisma);
  if (scope === "overview") return readOverview(prisma);
  const scopes = {
    all: keys,
    reports: ["reports"],
  };
  if (typeof scope !== "string" || !Object.hasOwn(scopes, scope)) throw new InputError("Nhóm Excel không hợp lệ");
  return prisma.$transaction(async tx => {
    const revision = await tx.excelRevision.findUnique({ where: { id: 1 } });
    if (!revision) throw new InputError("Cần chạy migration dữ liệu Excel trên máy chủ");
    const result = { version: revision.version };
    for (const key of scopes[scope]) result[key] = await readCollection(tx, key);
    return result;
  }, { isolationLevel: "RepeatableRead", timeout: 30000 });
}

function prepare(input) {
  if (!Number.isSafeInteger(input?.version) || input.version < 0) throw new StateConflict();
  const changes = input.changes;
  if (!object(changes)) throw new InputError("Thiếu dữ liệu Excel thay đổi");
  const writes = [];
  for (const key of Object.keys(changes)) {
    if (!Object.hasOwn(tables, key) || changes[key] == null) throw new InputError("Nhóm Excel không hợp lệ");
    const value = excelImportData(changes)[key];
    const rows = key === "routeMap"
      ? Object.entries(value).map(([key, columns]) => {
          if (!object(columns)) throw new InputError("Ánh xạ cột không hợp lệ");
          return { key, columns };
        })
      : value.map((item, i) => encode(key, item, i));
    writes.push({ key, rows });
  }
  return writes;
}

async function syncCollection(tx, { key, rows }) {
  const model = tx[tables[key][0]];
  const id = key === "routeMap" ? "key" : "position";
  const existing = new Map((await model.findMany()).map(row => [row[id], row]));
  const changed = [];
  for (const row of rows) {
    if (!isDeepStrictEqual(row, existing.get(row[id]))) changed.push(row);
    else existing.delete(row[id]);
  }
  if (key === "routeReg" && changed.length) {
    const names = new Set(changed.map(row => row.route));
    await tx.route.createMany({ data: [...names].map(name => ({ name })), skipDuplicates: true });
  }
  // Replace only changed positions and remove rows missing from this collection.
  if (existing.size) await model.deleteMany({ where: { [id]: { in: [...existing.keys()] } } });
  if (changed.length) await model.createMany({ data: changed });
  if (key === "routeReg") await tx.route.deleteMany({ where: { segments: { none: {} } } });
}

// Sheet positions and row indices belong to one locked Excel revision.
// Only editable metadata and the changed rows cross the wire.
function routeDelta(input) {
  const { segments = [], sheets = [], changes } = input;
  if (!Array.isArray(segments) || !Array.isArray(sheets) || !object(changes) ||
      (segments.length && changes.routeReg) || (sheets.length && changes.routeSheets))
    throw new InputError("Thay đổi tuyến không hợp lệ");
  const ids = new Set();
  const updates = segments.map(item => {
    const { segmentId, position, ...data } = encode("routeReg", item, 0);
    if (!segmentId || ids.has(segmentId)) throw new InputError("ID đoạn tuyến thiếu hoặc trùng");
    ids.add(segmentId);
    return { segmentId, data };
  });
  const positions = new Set();
  for (const sheet of sheets) {
    if (!object(sheet) || !Number.isSafeInteger(sheet.position) || sheet.position < 0 ||
        positions.has(sheet.position) || !object(sheet.rows) || !object(sheet.extra))
      throw new InputError("Sheet tuyến không hợp lệ");
    positions.add(sheet.position);
    for (const [index, cells] of Object.entries(sheet.rows)) {
      if (!/^(0|[1-9][0-9]{0,8})$/.test(index) || !Array.isArray(cells))
        throw new InputError("Dòng tuyến không hợp lệ");
    }
    if (Object.keys(sheet.extra).some(key => !["merged", "superseded", "deleted"].includes(key)) ||
        ("merged" in sheet.extra && typeof sheet.extra.merged !== "boolean") ||
        ["superseded", "deleted"].some(k => k in sheet.extra &&
          (!Array.isArray(sheet.extra[k]) || sheet.extra[k].some(x => typeof x !== "string"))))
      throw new InputError("Thông tin sheet không hợp lệ");
  }
  return { updates, sheets };
}

async function writeRouteDelta(tx, { updates, sheets }) {
  if (updates.length) {
    const names = new Set(updates.map(u => u.data.route));
    await tx.route.createMany({ data: [...names].map(name => ({ name })), skipDuplicates: true });
    for (const { segmentId, data } of updates) {
      const result = await tx.routeSegment.updateMany({ where: { segmentId }, data });
      if (!result.count) throw new StateConflict();
    }
    await tx.route.deleteMany({ where: { segments: { none: {} } } });
  }
  for (const { position, rows, extra } of sheets) {
    const indexes = Object.keys(rows).map(Number);
    const first = indexes.length ? Math.min(...indexes) : null;
    const last = indexes.length ? Math.max(...indexes) : null;
    const count = await tx.$executeRaw`
      UPDATE "ExcelSheet" AS s SET
        extra = s.extra || ${JSON.stringify(extra)}::jsonb,
        aoa = CASE WHEN ${first}::int IS NULL THEN s.aoa
          WHEN ${first}::int = ${last}::int THEN
            jsonb_set(s.aoa, ARRAY[${first}::text], ${JSON.stringify(rows[first] ?? null)}::jsonb, false)
          ELSE (SELECT jsonb_agg(COALESCE(${JSON.stringify(rows)}::jsonb -> ((n-1)::text), cell) ORDER BY n)
                FROM jsonb_array_elements(s.aoa) WITH ORDINALITY AS cells(cell,n)) END
      WHERE s.position = ${position}::int AND
        (${first}::int IS NULL OR (${first}::int > COALESCE(s."headerRow", 0)
          AND ${last}::int < jsonb_array_length(s.aoa)))`;
    if (!count) throw new StateConflict();
  }
}

async function commit(prisma, input, imported, batches = [], delta) {
  const writes = prepare(input);
  return prisma.$transaction(async tx => {
    const lock = await tx.excelRevision.updateMany({
      where: { id: 1, version: input.version }, data: { version: { increment: 1 } },
    });
    if (!lock.count) throw new StateConflict();
    const version = input.version + 1;
    for (const write of writes) await syncCollection(tx, write);
    if (delta) await writeRouteDelta(tx, delta);
    for (const { ids, changes, previous } of batches) {
      const result = await tx.incident.updateMany({ where: { id: { in: ids }, ...previous }, data: changes });
      if (result.count !== ids.length) throw new StateConflict();
    }
    if (imported) {
      const { incidents, previous, files, userId } = imported;
      const additions = [];
      for (const incident of incidents) {
        const original = previous.get(incident.id);
        if (!original) {
          additions.push(incident);
          continue;
        }
        const result = await tx.incident.updateMany({ where: original, data: incident });
        if (!result.count) throw new StateConflict();
      }
      if (additions.length) await tx.incident.createMany({ data: additions });
      await tx.excelImport.create({ data: {
        revision: version, files, userId, incidentCount: incidents.length,
        collections: writes.map(w => w.key),
      } });
    }
    return { version };
  }, { timeout: 60000 });
}

export async function saveExcelData(prisma, input) {
  return commit(prisma, input);
}

export async function importExcel(prisma, input, userId) {
  const incidents = incidentList(input?.incidents);
  const previous = new Map(incidentList(input.previous ?? []).map(row => [row.id, row]));
  const files = input.files ?? [];
  if (!Array.isArray(files) || files.some(file => typeof file !== "string")) {
    throw new InputError("Tên file nhập không hợp lệ");
  }
  return commit(prisma, input.excelData, { incidents, previous, files, userId });
}

// Only fields derived from a route edit may be patched. Group identical changes
// so renaming a road with many incidents usually takes one UPDATE.
export async function saveRouteChanges(prisma, input) {
  if (!Array.isArray(input?.incidents)) throw new InputError("Thiếu danh sách vụ TNGT");
  const seen = new Set();
  const batches = new Map();
  for (const item of input.incidents) {
    if (!object(item) || typeof item.id !== "string" || !item.id.trim() || seen.has(item.id)
        || !object(item.changes) || !Object.keys(item.changes).length) {
      throw new InputError("Thay đổi vụ TNGT không hợp lệ");
    }
    seen.add(item.id);
    const changes = {};
    for (const field of Object.keys(item.changes).sort()) {
      const value = item.changes[field];
      const valid = ["route", "office", "project", "mgmt"].includes(field)
        ? typeof value === "string"
        : ["lat", "lng"].includes(field) && Number.isFinite(value);
      if (!valid) throw new InputError("Trường cập nhật tuyến không hợp lệ");
      changes[field] = value;
    }
    const previous = item.previous ?? {};
    if (!object(previous) || Object.keys(previous).some(field =>
      !Object.hasOwn(changes, field) || typeof previous[field] !== typeof changes[field]))
      throw new InputError("Dữ liệu vụ TNGT ban đầu không hợp lệ");
    const key = JSON.stringify([changes, previous]);
    if (!batches.has(key)) batches.set(key, { ids: [], changes, previous });
    batches.get(key).ids.push(item.id);
  }
  return commit(prisma, input, undefined, batches.values(), routeDelta(input));
}
