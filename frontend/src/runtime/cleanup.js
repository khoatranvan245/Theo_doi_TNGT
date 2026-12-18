import { createView } from "./core/view.js";
import { ensureExcelData } from "./excel/load.js";
import { DEFAULT_SETTINGS, LS, S, idb } from "./core/state.js";
import { $, norm, toast } from "./core/format.js";
import { backupJSON } from "./backup.js";
import { saveInc, saveReg } from "./core/persistence.js";
import { lastImportLog } from "./reports/monthly.js";
import { persistShared, saveRouteSettings } from "./core/shared.js";
import { loadSettingsForm } from "./settings.js";
import { PRELOAD_VER, REPORTS_VER } from "./excel/importRoutes.js";
import { DXF } from "./dashboard/charts.js";
import { setLastSpots } from "./incidents/blackspots.js";
import { renderAll } from "./navigation.js";

export const cleanupFormView = createView();

/* ============ XÓA TOÀN BỘ DỮ LIỆU ĐỂ NHẬP MỚI LẠI (có sao lưu trước, xác nhận bằng cách gõ XÓA, không tự nạp lại dữ liệu cũ) ============ */
async function openWipeAll() {
  if (!(await ensureExcelData("sheets", "reports"))) return;
  const n = S.incidents.filter((i) => !i.demo).length;
  cleanupFormView.publish({ n });
}

function closeWipeAll() {
  cleanupFormView.publish(null);
}

async function wipeAllData() {
  if (norm($("wipeConfirm").value) !== "xoa") {
    alert("Hãy gõ chữ XÓA vào ô xác nhận để tiếp tục.");
    return;
  }
  const c = (id) => $(id).checked,
    done = [];
  if (c("wBackup") && !(await backupJSON())) return;
  if (c("wInc")) {
    const n = S.incidents.length;
    S.incidents = [];
    saveInc();
    done.push(n + " vụ TNGT");
  }
  if (c("wRep")) {
    S.reports = [];
    S.companies = [];
    LS.set("tngt_reports", []);
    LS.set("tngt_companies", []);
    lastImportLog.length = 0;
    done.push("báo cáo tháng, DNDA");
  }
  if (c("wHandling")) {
    S.handling = [];
    await persistShared({ handling: [] });
    done.push("hồ sơ xử lý");
  }
  if (c("wRoute")) {
    S.routeReg = [];
    S.regDel = [];
    S.routeSheets = [];
    S.routeMap = {};
    saveReg();
    LS.set("tngt_regdel", []);
    LS.set("tngt_routemap", {});
    await idb.del("routeSheets");
    done.push("số liệu tuyến, danh mục tuyến");
  }
  if (c("wRules")) {
    delete S.settings.routeAlias;
    delete S.settings.routeFix;
    S.settings.deletedRouteFiles = [];
    saveRouteSettings();
  }
  if (c("wSet")) {
    S.settings = JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
    saveRouteSettings();
    try {
      loadSettingsForm();
    } catch (e) {}
    done.push("cài đặt");
  }
  LS.set("tngt_preload_ver", PRELOAD_VER);
  LS.set("tngt_reports_ver", REPORTS_VER);
  LS.set("tngt_wipe_prompt", "20261117"); // không tự nạp lại dữ liệu có sẵn khi mở lại phần mềm
  DXF.dims = {};
  DXF.bucket = null;
  setLastSpots([]);
  closeWipeAll();
  renderAll();
  toast(
    "Đã xóa: " + (done.join("; ") || "không có mục nào được chọn") + ". Có thể nhập số liệu mới.",
  );
}

export { closeWipeAll, openWipeAll, wipeAllData };
