const groups = {
  overview: ["routeReg", "companies"],
  sheets: ["routeSheets", "routeMap", "regDel"],
  reports: ["reports"],
};

// Large imports and structural changes still use the collection API.
function routeDelta(key, previous, current) {
  const before = JSON.parse(previous);
  if (before.length !== current.length) return null;
  const edits = [];
  for (let position = 0; position < current.length; position++) {
    const old = before[position], item = current[position];
    if (key === "routeReg") {
      if (!item.segmentId || item.segmentId !== old.segmentId) return null;
      if (JSON.stringify(old) !== JSON.stringify(item)) edits.push(item);
      continue;
    }
    if (old.aoa.length !== item.aoa.length) return null;
    const extra = {}, rows = {};
    for (const field of new Set([...Object.keys(old), ...Object.keys(item)])) {
      if (field === "aoa" || JSON.stringify(old[field]) === JSON.stringify(item[field])) continue;
      if (!["merged", "superseded", "deleted"].includes(field) || !(field in item)) return null;
      extra[field] = item[field];
    }
    for (let i = 0; i < item.aoa.length; i++) {
      if (JSON.stringify(old.aoa[i]) === JSON.stringify(item.aoa[i])) continue;
      if (i <= (item.headerRow ?? 0) ||
          (i === item.aoa.length - 1 && item.aoa[i].every(v => v == null || v === ""))) return null;
      rows[i] = item.aoa[i];
    }
    if (Object.keys(rows).length || Object.keys(extra).length) edits.push({ position, rows, extra });
  }
  return edits;
}

// A collection absent from the cache must never be sent as an empty array.
export function createExcelStore(state, read, post) {
  const loaded = new Set();
  const requests = new Map();
  const saved = new Map();
  let version;
  let routeNames = [];

  function load(scope, initialData) {
    if (loaded.has(scope)) return Promise.resolve();
    if (requests.has(scope)) return requests.get(scope);
    const source = initialData === undefined ? read("excelData", scope) : Promise.resolve(initialData);
    const request = source.then(data => {
      if (!Number.isInteger(data?.version) || !groups[scope].every(key =>
        key === "routeMap" ? data[key] && typeof data[key] === "object" && !Array.isArray(data[key])
          : Array.isArray(data[key]))) {
        throw new Error("Máy chủ chưa hỗ trợ dữ liệu Excel theo nhóm.");
      }
      if (scope === "overview" && (!Array.isArray(data.routeNames) || !Array.isArray(data.periods))) {
        throw new Error("Dữ liệu tổng quan Excel không hợp lệ.");
      }
      if (version !== undefined && version !== data.version) {
        throw new Error("Dữ liệu Excel đã thay đổi. Hãy tải lại trang.");
      }
      version = data.version;
      if (scope === "overview") {
        routeNames = data.routeNames;
        state.reports = data.periods;
        state.routeSheets = [];
        state.routeMap = {};
        state.regDel = [];
      }
      for (const key of groups[scope]) {
        state[key] = data[key];
        saved.set(key, JSON.stringify(data[key]));
      }
      loaded.add(scope);
    }).finally(() => requests.delete(scope));
    requests.set(scope, request);
    return request;
  }

  // Capture the registry and the corresponding incident patches together.
  // Compare with the last successful revision only when the queue runs.
  function prepareRouteSave(incidents = []) {
    const snapshot = new Map();
    for (const key of ["routeReg", "routeSheets", "regDel", "routeMap"]) {
      if (saved.has(key)) snapshot.set(key, JSON.stringify(state[key]));
    }
    return () => save(undefined, incidents, snapshot);
  }

  async function save(importData, incidents = [], snapshot) {
    const changes = {}, delta = {};
    const next = new Map();
    for (const [key, previous] of saved) {
      if (snapshot && !snapshot.has(key)) continue;
      const current = snapshot ? snapshot.get(key) : JSON.stringify(state[key]);
      if (previous === current) continue;
      const value = JSON.parse(current);
      const edits = snapshot && (key === "routeReg" || key === "routeSheets")
        ? routeDelta(key, previous, value) : null;
      if (edits) delta[key === "routeReg" ? "segments" : "sheets"] = edits;
      else changes[key] = value;
      next.set(key, current);
    }
    if (!importData && !incidents.length && next.size === 0) return;
    const excelData = { version, changes };
    const response = await post(importData
      ? { action: "importExcel", data: { ...importData, excelData } }
      : incidents.length || delta.segments || delta.sheets
        ? { action: "saveRouteChanges", data: { ...excelData, ...delta, incidents } }
        : { action: "saveExcelData", data: excelData });
    version = response.data.version;
    for (const [key, value] of next) saved.set(key, value);
  }

  return { load, save, prepareRouteSave, has: scope => loaded.has(scope), routeNames: () => routeNames };
}
