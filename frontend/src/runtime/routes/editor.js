import { createView } from "../core/view.js";
import { preloadRoutes } from "../../data/preload.js";
import { MG_B, RR_LABEL, normMg } from "../core/constants.js";
import { LS, S, connection } from "../core/state.js";
import { loadPreload, saveRouteSheets } from "../excel/importRoutes.js";
import { patchIncident, saveRouteEdit } from "../core/persistence.js";
import { applyRegFromExcel } from "./registry.js";
import { applyCompanies } from "./companies.js";
import { refreshIncidentCoords } from "../excel/routeMapping.js";
import { renderAll } from "../navigation.js";
import { $, kmVal, norm, toast } from "../core/format.js";
import { invalidateRouteIndex, mk, regKey, regLookup, renameRoute } from "./lookup.js";
import { findRegOfRow, regEntryFromRow, routeRowRemoveReg, rowIdKey } from "./segments.js";
import { renderRoutes, visibleRouteColumns } from "./table.js";
import { kmCellVal } from "../excel/coordinates.js";
import { saveRouteSettings } from "../core/shared.js";

export const routeRowFormView = createView();

/* ============ SỬA / XÓA SỐ LIỆU TUYẾN (Excel): tự cập nhật danh mục tuyến, BOT/DNDA, bản đồ, bộ lọc, vụ TNGT, Dashboard ============ */

let RRE = { si: -1, ri: -1 };

/** Sau khi sửa / xóa: đồng bộ danh mục tuyến, BOT-DNDA, các vụ TNGT, tọa độ, bộ lọc, bản đồ, Dashboard, báo cáo */
async function routeChanged(msg, ctx = {}) {
  const { eOld, eNew, aff = [], patches = new Map(), rebuild = true, records } = ctx;
  const start = ctx.start ?? performance.now();
  for (const x of aff) {
    if (eNew.route !== eOld.route && (x.route === eOld.route || x.route === ctx.previousRoute))
      patchIncident(patches, x, { route: eNew.route });
    if (eNew.office && eNew.office !== eOld.office && x.office === eOld.office)
      patchIncident(patches, x, { office: eNew.office });
    if (eNew.project !== eOld.project && normMg(x.mgmt) === MG_B &&
        (!x.project || x.project === eOld.project))
      patchIncident(patches, x, { project: eNew.project });
  }
  const nUp = aff.length ? patches.size : 0;
  if (rebuild) applyRegFromExcel(true, false);
  if (rebuild || records?.length) applyCompanies(records, false);
  invalidateRouteIndex();
  const registryDone = performance.now();
  const nc = ctx.coords === false ? 0 : refreshIncidentCoords(patches, ctx.matches);
  const coordsDone = performance.now();
  if (!connection.connected) {
    LS.set("tngt_routemap", S.routeMap);
    LS.set("tngt_regdel", S.regDel);
    await saveRouteSheets();
  }
  const pending = saveRouteEdit(patches);
  const rules = ctx.settingsChanged ? saveRouteSettings() : undefined;
  renderAll();
  const rendered = performance.now();
  try {
    await Promise.all([pending, rules]);
  } catch {
    // The write queue reports conflicts. Never show a success toast on failure.
    return;
  }
  const saved = performance.now();
  console.debug("Thời gian cập nhật tuyến (ms)", {
    registry: registryDone - start, coordinates: coordsDone - registryDone,
    save: saved - rendered, render: rendered - coordsDone, incidents: patches.size,
  });
  toast(msg + (nUp ? ` – đồng bộ ${nUp} vụ TNGT` : "") + (nc ? `, bổ sung tọa độ ${nc} vụ` : ""));
}

function delRouteRow(si, ri) {
  const sh = S.routeSheets[si];
  if (!sh) return;
  const m = S.routeMap[mk(sh)] || {},
    row = sh.aoa[ri];
  if (!row) return;
  const e = regEntryFromRow(sh, m, row),
    lbl = e
      ? `${e.route} (${e.office || "?"}, Km ${e.kmFrom ?? "?"} – ${e.kmTo ?? "?"})`
      : `dòng ${ri - sh.headerRow}`;
  const rg = e ? findRegOfRow(sh, e.gk) : null,
    nInc = rg ? S.incidents.filter((x) => regLookup(x.route, x.office, kmVal(x)) === rg).length : 0;
  if (
    !confirm(
      `Xóa dòng số liệu tuyến: ${lbl}?\n\nĐoạn này cũng bị xóa khỏi Danh mục tuyến; bản đồ, bộ lọc, Tổng quan, phân loại Nhóm A/B và báo cáo tự cập nhật.${nInc ? `\nCó ${nInc} vụ TNGT thuộc đoạn này sẽ chuyển sang “Chưa phân loại” (số liệu vụ không bị xóa).` : ""}`,
    )
  )
    return;
  const id = rowIdKey(sh, row);
  sh.aoa.splice(ri, 1);
  sh.deleted = sh.deleted || [];
  if (id && !sh.deleted.includes(id)) sh.deleted.push(id);
  sh.merged = true;
  if (e) routeRowRemoveReg(sh, e.gk);
  routeChanged(`Đã xóa dòng ${lbl}`);
}
// Keep the original column indices for mappings and round-trip edits.

function editRouteRow(si, ri) {
  const sh = S.routeSheets[si];
  if (!sh) return;
  const hdr = (sh.aoa[sh.headerRow] || []).map(String),
    m = S.routeMap[mk(sh)] || {},
    isNew = ri < 0,
    row = isNew ? new Array(hdr.length).fill("") : sh.aoa[ri];
  if (!row) return;
  RRE = { si, ri };
  const lab = {};
  Object.keys(RR_LABEL).forEach((k) => {
    if (m[k] !== undefined && m[k] !== "" && m[k] !== null) {
      const c = +m[k];
      if (!isNaN(c) && k !== "label") lab[c] = (lab[c] ? lab[c] + " / " : "") + RR_LABEL[k];
    }
  });
  const columns = visibleRouteColumns(hdr),
    mapped = columns.filter((c) => c in lab),
    others = columns.filter((c) => !(c in lab));
  const e0 = isNew ? null : regEntryFromRow(sh, m, row),
    rg = e0 && findRegOfRow(sh, e0.gk),
    nInc = rg ? S.incidents.filter((x) => regLookup(x.route, x.office, kmVal(x)) === rg).length : 0;
  routeRowFormView.publish({ isNew, sh, nInc, mapped, others, lab, hdr, row });
}

function closeRouteRow() {
  routeRowFormView.publish(null);

  RRE = { si: -1, ri: -1 };
}

async function saveRouteRow() {
  const start = performance.now();
  const { si, ri } = RRE,
    sh = S.routeSheets[si];
  if (!sh) return;
  const m = S.routeMap[mk(sh)] || {},
    hdr = (sh.aoa[sh.headerRow] || []).map(String),
    isNew = ri < 0;
  const row = isNew ? new Array(hdr.length).fill("") : sh.aoa[ri],
    old = isNew ? null : row.slice(),
    nr = row.slice();
  hdr.forEach((_, c) => {
    const el = $("rr_" + c);
    if (!el) return;
    let v = el.value.trim();
    const o = nr[c];
    if (typeof o === "number" && v !== "" && /^-?\d+([.,]\d+)?$/.test(v)) v = +v.replace(",", ".");
    if (String(o ?? "").trim() !== String(v)) nr[c] = v;
  });
  if (!isNew && nr.every((v, c) => v === row[c])) return closeRouteRow();
  if (m.name !== undefined && m.name !== "" && String(nr[+m.name] ?? "").trim() === "") {
    alert("Tên tuyến không được để trống.");
    return;
  }
  for (const k of ["kmStart", "kmEnd"]) {
    if (m[k] !== undefined && m[k] !== "") {
      const v = nr[+m[k]];
      if (String(v ?? "").trim() !== "" && kmCellVal(v) === null) {
        alert("Lý trình không hợp lệ: “" + v + "” (nhập dạng 1205.5 hoặc Km1205+500).");
        return;
      }
    }
  }
  const eOld = old ? regEntryFromRow(sh, m, old) : null,
    eNew = regEntryFromRow(sh, m, nr),
    idOld = old ? rowIdKey(sh, old) : "",
    idNew = rowIdKey(sh, nr);
  const rebuildEntry = isNew || JSON.stringify(eOld) !== JSON.stringify(eNew);
  const rg = rebuildEntry && eOld && findRegOfRow(sh, eOld.gk);
  const sync = rg && eNew && ["route", "office", "project"].some(k => eOld[k] !== eNew[k]);
  const aff = sync ? S.incidents.filter(x => regLookup(x.route, x.office, kmVal(x)) === rg) : [];
  const coords = isNew || ["name", "desc", "km", "kmStart", "kmEnd", "lat", "lng", "latEnd", "lngEnd", "office", "unit", "rtype"]
    .some(k => m[k] !== "" && m[k] != null && old[m[k]] !== nr[m[k]]);
  const names = new Set([eOld?.road, eOld?.route, eNew?.road, eNew?.route, old?.[m.name], nr[m.name]]
    .filter(Boolean).map(v => norm(renameRoute(v))));
  const matches = (x) => {
    if (names.has(norm(renameRoute(x.route)))) return true;
    const segment = regLookup(x.route, null, kmVal(x));
    return segment && names.has(norm(renameRoute(segment.road || segment.route)));
  };
  // A registry entry can represent duplicate spreadsheet rows. Keep the
  // old segment if another source row still refers to the original key.
  const shared = rg && eNew && eOld.gk !== eNew.gk && S.routeSheets.some(sheet => {
    const map = S.routeMap[mk(sheet)] || {};
    const col = map.name;
    if (col == null || col === "") return false;
    return sheet.aoa.some((other, index) => index > sheet.headerRow && other !== row &&
      regEntryFromRow(sheet, map, other)?.gk === eOld.gk);
  });
  // Keep the UUID and position unless the edit splits or merges segments.
  let rebuild = rebuildEntry, records;
  if (rg && eNew && !shared && !S.routeReg.some(r => r !== rg &&
      (regKey(r) === eNew.gk || r.origKey === eNew.gk || regKey(r) === eOld.gk))) {
    const { gk, mgRaw, ...replacement } = eNew;
    if (rg.segmentId) replacement.segmentId = rg.segmentId;
    S.routeReg[S.routeReg.indexOf(rg)] = replacement;
    records = [replacement];
    rebuild = false;
  } else if (rebuildEntry && eOld) routeRowRemoveReg(sh, eOld.gk);
  if (isNew) sh.aoa.push(nr);
  else sh.aoa[ri] = nr;
  sh.deleted = sh.deleted || [];
  sh.superseded = sh.superseded || [];
  if (idOld && idOld !== idNew && !sh.deleted.includes(idOld) && !sh.superseded.includes(idOld))
    sh.superseded.push(idOld);
  if (idNew) {
    sh.deleted = sh.deleted.filter((k) => k !== idNew);
    sh.superseded = sh.superseded.filter((k) => k !== idNew);
  }
  sh.merged = true;
  if (rebuildEntry && eNew) {
    S.regDel = S.regDel.filter((k) => k !== eNew.gk);
  }
  closeRouteRow();
  await routeChanged(isNew ? "Đã thêm dòng số liệu tuyến" : "Đã lưu dòng số liệu tuyến", {
    start, aff, rebuild, records, coords, matches, previousRoute: rg?.route,
    eOld,
    eNew,
  });
}

async function delRouteSheet(si) {
  const sh = S.routeSheets[si];
  if (!sh) return;
  const nRows = Math.max(0, sh.aoa.length - sh.headerRow - 1),
    nReg = S.routeReg.filter((x) => (x.src || "") === (sh.file || "")).length;
  if (
    !confirm(
      `Xóa toàn bộ sheet “${sh.name}” của file ${sh.file || ""} (${nRows} dòng)?\n\nCác đoạn tuyến của file này (${nReg} đoạn, kể cả dòng đã sửa tay) cũng bị xóa khỏi Danh mục tuyến. Các vụ TNGT không bị xóa nhưng có thể chuyển sang “Chưa phân loại”. Bản đồ, bộ lọc, Tổng quan và báo cáo tự cập nhật.`,
    )
  )
    return;
  S.routeSheets.splice(si, 1);
  delete S.routeMap[mk(sh)];
  if (!S.routeSheets.some((x) => x.file === sh.file)) {
    S.settings.deletedRouteFiles = [...new Set([...(S.settings.deletedRouteFiles || []), sh.file])];
    saveRouteSettings();
  }
  S.routeReg = S.routeReg.filter((x) => (x.src || "") !== (sh.file || ""));
  await routeChanged(
    `Đã xóa sheet “${sh.name}” (${nRows} dòng) và ${nReg} đoạn trong Danh mục tuyến`,
  );
}

async function restoreDeletedRows(si) {
  const sh = S.routeSheets[si];
  if (!sh) return;
  const n = (sh.deleted || []).length;
  sh.deleted = [];
  const inPre = preloadRoutes.some((p) => p.file === sh.file);
  if (inPre) {
    loadPreload();
    await routeChanged(`Đã khôi phục ${n} dòng đã xóa từ số liệu có sẵn`);
  } else {
    await saveRouteSheets();
    renderRoutes();
    toast("Đã bỏ danh sách dòng đã xóa. Để lấy lại các dòng đó, hãy nạp lại file nguồn.");
  }
}

export {
  closeRouteRow,
  delRouteRow,
  delRouteSheet,
  editRouteRow,
  restoreDeletedRows,
  routeChanged,
  saveRouteRow,
};
