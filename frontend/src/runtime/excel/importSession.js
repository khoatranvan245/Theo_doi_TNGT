import { IS_ADMIN, IS_EMPLOYEE } from "../core/access.js";
import { $ } from "../core/format.js";
import { assets } from "../core/libraries.js";
import { S, connection, excelStore, queueBackendWrite } from "../core/state.js";
import { renderAll } from "../navigation.js";
import { loadBackendData, saveRouteSettings } from "../core/shared.js";
import { ensureExcelData } from "./load.js";
import { gsPost } from "../core/api.js";
import { showExcelHistory } from "../routes/table.js";

async function withExcelImport(operation, employeeIncidentImport = false, files = []) {
  if (IS_EMPLOYEE && !employeeIncidentImport) {
    throw new Error(
      "Nhân viên chỉ được nhập vụ TNGT bằng biểu mẫu hoặc Excel.",
    );
  }
  const excelLoading = $("excelLoading");
  if (excelLoading.open) return;
  const status = $("excelLoadingStatus");
  status.textContent = "Đang đọc và xử lý file…";
  excelLoading.showModal();
  try {
    await assets.loadLibrary("excel");
    // Paint the dialog before synchronous workbook parsing starts.
    await new Promise((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(resolve)),
    );
    return await processExcelImport(operation, status, files);
  } finally {
    excelLoading.close();
  }
}

function excelImportSnapshot() {
  return structuredClone({
    incidents: S.incidents,
    settings: S.settings,
    routeSheets: S.routeSheets,
    routeMap: S.routeMap,
    routeReg: S.routeReg,
    regDel: S.regDel,
    reports: S.reports,
    companies: S.companies,
  });
}

function restoreExcelImport(previous) {
  Object.assign(S, previous);
  renderAll();
}

async function processExcelImport(operation, status, files) {
  if (!connection.connected) await loadBackendData();
  if (!(await ensureExcelData("sheets", "reports"))) return false;
  const previous = excelImportSnapshot();
  connection.importDepth++;
  try {
    const result = await operation();
    if (result === null || result === false) {
      restoreExcelImport(previous);
      return result;
    }
    status.textContent = "Đang lưu dữ liệu lên máy chủ…";
    if (IS_EMPLOYEE) {
      const previousIds = new Set(previous.incidents.map(({ id }) => id));
      const additions = S.incidents.filter(
        (incident) => !incident.demo && !previousIds.has(incident.id),
      );
      S.incidents = [...previous.incidents, ...additions];
      renderAll();
      await gsPost({ action: "bulk", data: additions, files });
    } else {
      const original = new Map(previous.incidents.map(row => [row.id, row]));
      const incidents = S.incidents.filter(row =>
        !row.demo && JSON.stringify(row) !== JSON.stringify(original.get(row.id)),
      );
      await queueBackendWrite(() => excelStore.save({
        incidents,
        previous: incidents.map(row => original.get(row.id)).filter(Boolean),
        files,
      }), "Không lưu được file Excel");
    }
    if (IS_ADMIN && $("excelHistory")?.open) showExcelHistory();
    return result;
  } catch (error) {
    restoreExcelImport(previous);
    throw error;
  } finally {
    connection.importDepth--;
    if (JSON.stringify(previous.settings) !== JSON.stringify(S.settings)) {
      saveRouteSettings();
    }
  }
}

export { excelImportSnapshot, restoreExcelImport, withExcelImport };
