const groups = {
  overview: ["routeReg", "companies"],
  sheets: ["routeSheets", "routeMap", "regDel"],
  reports: ["reports"],
};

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

  // Called in the runtime's write queue. Advance the baseline only on success.
  async function save(importData) {
    const changes = {};
    const next = new Map();
    for (const [key, previous] of saved) {
      const current = JSON.stringify(state[key]);
      if (previous === current) continue;
      changes[key] = JSON.parse(current);
      next.set(key, current);
    }
    if (!importData && next.size === 0) return;
    const excelData = { version, changes };
    const response = await post(importData
      ? { action: "importExcel", data: { ...importData, excelData } }
      : { action: "saveExcelData", data: excelData });
    version = response.data.version;
    for (const [key, value] of next) saved.set(key, value);
  }

  return { load, save, has: scope => loaded.has(scope), routeNames: () => routeNames };
}
