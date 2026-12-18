import { LS, S, idb } from "../core/state.js";
import { mk } from "./lookup.js";
import { populateFilters } from "../filters.js";
import { applyRegFromExcel } from "./registry.js";
import { toast } from "../core/format.js";
import { completeMap } from "../excel/routeMapping.js";
import { saveRouteSheets } from "../excel/importRoutes.js";
import { renderRoutes } from "./table.js";
import { saveReg } from "../core/persistence.js";
import { renderAll } from "../navigation.js";
import { ensureLibrary } from "../core/libraries.js";

function setMap(si, k, v) {
  const n = mk(S.routeSheets[si]);
  S.routeMap[n] = Object.assign({}, S.routeMap[n], { [k]: v });
  LS.set("tngt_routemap", S.routeMap);
  populateFilters();
  if (
    [
      "office",
      "mgmt",
      "project",
      "desc",
      "unit",
      "rtype",
      "kmStart",
      "kmEnd",
      "len",
      "name",
    ].includes(k)
  )
    applyRegFromExcel(true);
  renderRoutes();
  toast("Đã cập nhật ánh xạ cột");
}

function setHeader(si, v) {
  const sh = S.routeSheets[si];
  sh.headerRow = Math.max(0, (parseInt(v, 10) || 1) - 1);
  S.routeMap[mk(sh)] = {};
  completeMap(sh);
  LS.set("tngt_routemap", S.routeMap);
  saveRouteSheets();
  renderRoutes();
}

async function clearRouteData() {
  if (
    !confirm(
      "Xóa toàn bộ số liệu tuyến đã nạp (kể cả VP III.1 có sẵn) và danh mục tuyến sinh ra từ file?",
    )
  )
    return;
  const files = new Set(S.routeSheets.map((s) => s.file));
  S.routeReg = S.routeReg.filter((r) => !files.has(r.src));
  saveReg();
  S.routeSheets = [];
  S.routeMap = {};
  LS.set("tngt_routemap", {});
  LS.set("tngt_preload_ver", "cleared");
  await idb.del("routeSheets");
  renderAll();
}

async function exportRouteData() {
  if (!(await ensureLibrary("excel"))) return;
  if (!S.routeSheets.length) {
    toast("Chưa có số liệu tuyến");
    return;
  }
  const wb = XLSX.utils.book_new();
  S.routeSheets.forEach((sh) =>
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.aoa_to_sheet(sh.aoa),
      ((sh.office || "") + " " + sh.name).trim().slice(0, 31),
    ),
  );
  XLSX.writeFile(wb, "so_lieu_tuyen_duong_khu_III.xlsx");
}

export { exportRouteData, setHeader, setMap };
