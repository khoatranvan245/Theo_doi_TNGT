import { mk } from "./lookup.js";
import { createView } from "../core/view.js";
import { MG_B, normMg } from "../core/constants.js";
import { S } from "../core/state.js";
import { $ } from "../core/format.js";
import { ensureLibrary } from "../core/libraries.js";
import { IS_ADMIN } from "../core/access.js";
import { gsGet } from "../core/api.js";

export const routeNamesView = createView(),
  routeSheetsView = createView(),
  excelHistoryView = createView({});

function routeNameRows() {
  const m = {};
  S.routeReg.forEach((r) => {
    const k = (r.office || "") + "|" + r.route;
    const e = (m[k] = m[k] || {
      office: r.office || "",
      road: r.road || r.route,
      route: r.route,
      segs: 0,
      branch: 0,
      lenD: 0,
      lenB: 0,
      proj: new Set(),
    });
    const isB = normMg(r.mgmt) === MG_B;
    if (r.main === false) {
      e.branch++;
      return;
    }
    e.segs++;
    if (r.len) {
      if (isB) e.lenB += r.len;
      else e.lenD += r.len;
    }
    if (isB && r.project) e.proj.add(r.project);
  });
  return Object.values(m);
}

async function exportRouteNames() {
  if (!(await ensureLibrary("excel"))) return;
  const rows = routeNameRows().map((e, i) => ({
    STT: i + 1,
    "Văn phòng": e.office,
    "Tuyến (Tên cao tốc/quốc lộ)": e.road,
    "Tên tuyến đường": e.route,
    "Số đoạn": e.segs,
    "Dài QL trực tiếp (km)": +e.lenD.toFixed(3),
    "Dài DN dự án/BOT (km)": +e.lenB.toFixed(3),
    "Dự án / DN": [...e.proj].join("; "),
    "Số đường nhánh/nút giao gộp": e.branch,
  }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), "Danh sách tuyến");
  XLSX.writeFile(wb, "danh_sach_ten_tuyen_duong.xlsx");
}

async function showExcelHistory() {
  if (!IS_ADMIN || !$("excelHistory").open) return;

  excelHistoryView.publish({ message: "Đang tải lịch sử…" });
  try {
    const rows = await gsGet("excelHistory");
    if (!rows.length) {
      excelHistoryView.publish({ message: "Chưa có lần nhập nào kể từ khi cập nhật." });
      return;
    }
    excelHistoryView.publish({ rows });
  } catch (error) {
    excelHistoryView.publish({ message: error.message });
  }
}

function renderRoutes() {
  routeNamesView.publish(routeNameRows());
  routeSheetsView.publish(S.routeSheets.map((sh) => ({ sh, m: S.routeMap[mk(sh)] || {} })));
}

function visibleRouteColumns(headers) {
  return headers
    .map((_, i) => i)
    .filter((i) => !/^(parentid|vidagis_id)$/i.test(headers[i].trim()));
}

export { exportRouteNames, renderRoutes, showExcelHistory, visibleRouteColumns };
