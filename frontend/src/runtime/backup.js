import { ensureExcelData } from "./excel/load.js";
import { LS, S, backendWriteQueue, normalizeSettings } from "./core/state.js";
import { ymdS } from "./dashboard/charts.js";
import { toast } from "./core/format.js";
import { commitShared } from "./core/shared.js";
import { saveInc, saveReg } from "./core/persistence.js";
import { saveRouteSheets } from "./excel/importRoutes.js";
import { setDupPolicy } from "./excel/mergeIncidents.js";
import { loadSettingsForm } from "./settings.js";
import { renderAll } from "./navigation.js";

async function backupJSON() {
  if (!(await ensureExcelData("sheets", "reports"))) return;
  const d = new Date(),
    data = {
      app: "TNGT-Khu-QLDB-III",
      savedAt: d.toISOString(),
      incidents: S.incidents,
      settings: S.settings,
      routeMap: S.routeMap,
      routeSheets: S.routeSheets,
      routeReg: S.routeReg,
      reports: S.reports,
      companies: S.companies,
      regDel: S.regDel,
      handling: S.handling,
    };
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(data)], { type: "application/json" }),
  );
  a.download = "sao_luu_TNGT_" + ymdS(d) + ".json";
  a.click();
  LS.set("tngt_last_backup", Date.now());
  toast(
    `Đã sao lưu ${S.incidents.length} vụ TNGT cùng danh mục tuyến, báo cáo tháng, DNDA và hồ sơ xử lý`,
  );
  return true;
}

async function restoreBackup(e) {
  const f = e.target.files[0];
  if (!f) return;
  try {
    const j = JSON.parse(await f.text());
    const shared = {};
    if (j.settings) shared.settings = normalizeSettings(j.settings);
    if (j.handling) shared.handling = j.handling;
    if (Object.keys(shared).length && !(await commitShared(shared))) return;
    if (j.incidents) {
      S.incidents = j.incidents;
      await saveInc();
    }
    if (j.routeSheets) {
      S.routeSheets = j.routeSheets;
      S.routeMap = j.routeMap || {};
      if (j.routeReg) {
        S.routeReg = j.routeReg;
        saveReg();
      }
      LS.set("tngt_routemap", S.routeMap);
      await saveRouteSheets();
    }
    if (j.reports) {
      S.reports = j.reports;
      LS.set("tngt_reports", S.reports);
    }
    if (j.companies) {
      S.companies = j.companies;
      LS.set("tngt_companies", S.companies);
    }
    if (j.regDel) {
      S.regDel = j.regDel;
      LS.set("tngt_regdel", S.regDel);
    }
    await backendWriteQueue;
    setDupPolicy(S.settings.dupPolicy);
    loadSettingsForm();
    renderAll();
    toast("Đã phục hồi dữ liệu");
  } catch (err) {
    toast("Không thể phục hồi dữ liệu: " + err.message);
  } finally {
    e.target.value = "";
  }
}

export { backupJSON, restoreBackup };
