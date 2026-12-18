import { feedback, notifyUser } from "../core/feedback.js";
import { preloadRoutes } from "../../data/preload.js";
import { LS, S, connection, idb, scheduleExcelDataSave } from "../core/state.js";
import { autoHeaderRow, detectOffice, mapSummary, refreshIncidentCoords } from "./routeMapping.js";
import { toast } from "../core/format.js";
import { findMergeTarget, mergeRouteSheet } from "./mergeSheets.js";
import { applyRegFromExcel } from "../routes/registry.js";
import { applyCompanies } from "../routes/companies.js";
import { saveInc, saveReg } from "../core/persistence.js";
import { renderAll } from "../navigation.js";
import { MG_B, normMg } from "../core/constants.js";
import { mk } from "../routes/lookup.js";
import { saveRouteSettings } from "../core/shared.js";

/** Nạp số liệu tuyến: gộp vào dữ liệu cũ, tự nhận Văn phòng và cột, rồi tự cập nhật danh mục tuyến, BOT/DNDA, tọa độ vụ TNGT, bản đồ, Dashboard */
async function importRouteSheets(fileName, sheets, officeSel, message = "routeMsg") {
  if (S.settings.deletedRouteFiles?.includes(fileName)) {
    S.settings.deletedRouteFiles = S.settings.deletedRouteFiles.filter((f) => f !== fileName);
  }
  let office = officeSel,
    how = "";
  if (office === "auto") {
    office = detectOffice(
      fileName,
      sheets.map((s) => s.aoa),
    );
    how = " (tự nhận từ tên file / nội dung)";
    if (!office) {
      notifyUser(
        message,
        "Chưa tự nhận được Văn phòng từ tên file “" +
          fileName +
          "” – hãy chọn Văn phòng (III.1…III.4) ở ô “Thuộc Văn phòng” rồi nạp lại file.",
        "text-red-700",
      );
      return null;
    }
  }
  const rpt = sheets.map((s) => {
    const hr = autoHeaderRow(s.aoa);
    return mergeRouteSheet({
      name: s.name,
      aoa: s.aoa,
      headerRow: hr,
      office,
      file: fileName,
      src: "user",
      key: fileName + "::" + s.name,
    });
  });
  LS.set("tngt_routemap", S.routeMap);
  await saveRouteSheets();
  const rg = applyRegFromExcel(true) || { n: 0, fl: 0, conf: [] };
  applyCompanies();
  const nc = refreshIncidentCoords();
  saveReg();
  if (nc) saveInc();
  renderAll();
  const totRows = rpt.reduce((s, r) => s + r.rows, 0),
    reg = S.routeReg.filter((r) => !office || (r.office || "") === office),
    nD = reg.filter((r) => normMg(r.mgmt) !== MG_B).length,
    nB = reg.filter((r) => normMg(r.mgmt) === MG_B).length,
    nProj = new Set(reg.filter((r) => normMg(r.mgmt) === MG_B).map((r) => r.project || "")).size;
  const noName = rpt.some((r) => r.sheetObj && !(S.routeMap[mk(r.sheetObj)] || {}).name);
  feedback[message].publish({
    routes: {
      rpt: rpt.map(({ sheetObj, ...item }) => ({
        ...item,
        mapping: sheetObj ? mapSummary(sheetObj) : null,
      })),
      office,
      noName,
      totRows,
      how,
      nD,
      nB,
      nProj,
      nc,
      rg,
    },
  });
  toast(`Đã nạp ${rpt.length} sheet, thêm ${rg.n} đoạn vào danh mục tuyến`);
  return { rpt, rg, nc, office };
}

async function saveRouteSheets() {
  if (connection.importDepth || connection.initializing) return;
  if (connection.connected) {
    await scheduleExcelDataSave();
    return;
  }
  try {
    await idb.set("routeSheets", { sheets: S.routeSheets });
  } catch (e) {
    toast("Không lưu được số liệu tuyến: " + e.message);
  }
}
const PRELOAD_VER = "VP1234-20261116";
const REPORTS_VER = "BC-TRONG-20261117";

function loadPreload() {
  const pk = structuredClone(preloadRoutes);
  const old = new Set();
  pk.forEach((p) => {
    old.add(p.file);
    (p.replaces || []).forEach((f) => old.add(f));
  });
  const hardOff = new Set(pk.filter((p) => p.hard).map((p) => p.office));
  if (hardOff.size) {
    // gói số liệu tuyến mới thay thế toàn bộ số liệu tuyến cũ của các Văn phòng này (không giữ lại dòng cũ, dòng sửa tay, dòng tự thêm từ báo cáo tháng)
    S.routeSheets
      .filter((s) => hardOff.has(s.office))
      .forEach((s) => {
        delete S.routeMap[mk(s)];
      });
    S.routeSheets = S.routeSheets.filter((s) => !hardOff.has(s.office));
    S.routeReg = S.routeReg.filter((r) => !hardOff.has(r.office) && r.src !== "bc-company");
    S.regDel = [];
    LS.set("tngt_regdel", S.regDel);
    S.settings.deletedRouteFiles = [];
    saveRouteSettings();
  }
  S.routeSheets = S.routeSheets.filter(
    (s) => s.merged || (s.src !== "preload" && !old.has(s.file)),
  );
  S.routeReg = S.routeReg.filter((r) => !old.has(r.src) || r.edited);
  const add = [];
  pk.filter((p) => !(S.settings.deletedRouteFiles || []).includes(p.file)).forEach((p) =>
    p.sheets.forEach((sh) => {
      const o = {
        name: sh.name,
        aoa: sh.aoa,
        headerRow: sh.headerRow,
        office: p.office,
        file: p.file,
        src: "preload",
        key: p.file + "::" + sh.name,
      };
      add.push(o);
      S.routeMap[mk(o)] = Object.assign({}, sh.map);
    }),
  );
  {
    const keep = [];
    add.forEach((o) => {
      const t = findMergeTarget(o);
      if (t && t.merged) mergeRouteSheet(o);
      else keep.push(o);
    });
    S.routeSheets = keep.concat(S.routeSheets);
  }
  LS.set("tngt_routemap", S.routeMap);
  applyRegFromExcel(true);
  applyCompanies();
  saveRouteSheets();
  LS.set("tngt_preload_ver", PRELOAD_VER);
  return true;
}

export { PRELOAD_VER, REPORTS_VER, importRouteSheets, loadPreload, saveRouteSheets };
