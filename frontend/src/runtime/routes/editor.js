import { createView } from "../core/view.js";
import { preloadRoutes } from "../../data/preload.js";
import { MG_B, RR_LABEL, normMg } from "../core/constants.js";
import { LS, S } from "../core/state.js";
import { loadPreload, saveRouteSheets } from "../excel/importRoutes.js";
import { saveInc, saveReg } from "../core/persistence.js";
import { applyRegFromExcel } from "./registry.js";
import { applyCompanies } from "./companies.js";
import { refreshIncidentCoords } from "../excel/routeMapping.js";
import { renderAll } from "../navigation.js";
import { $, kmVal, toast } from "../core/format.js";
import { mk, regLookup } from "./lookup.js";
import { findRegOfRow, regEntryFromRow, routeRowRemoveReg, rowIdKey } from "./segments.js";
import { renderRoutes, visibleRouteColumns } from "./table.js";
import { kmCellVal } from "../excel/coordinates.js";
import { saveRouteSettings } from "../core/shared.js";

export const routeRowFormView = createView();

/* ============ SỬA / XÓA SỐ LIỆU TUYẾN (Excel): tự cập nhật danh mục tuyến, BOT/DNDA, bản đồ, bộ lọc, vụ TNGT, Dashboard ============ */

let RRE = { si: -1, ri: -1 };

/** Sau khi sửa / xóa: đồng bộ danh mục tuyến, BOT-DNDA, các vụ TNGT, tọa độ, bộ lọc, bản đồ, Dashboard, báo cáo */
async function routeChanged(msg, ctx) {
  ctx = ctx || {};
  let nUp = 0;
  if (ctx.eOld && ctx.eNew && ctx.aff && ctx.aff.length) {
    ctx.aff.forEach((x) => {
      let ch = false;
      if (ctx.eNew.route !== ctx.eOld.route && x.route === ctx.eOld.route) {
        x.route = ctx.eNew.route;
        ch = true;
      }
      if (ctx.eNew.office && ctx.eNew.office !== ctx.eOld.office && x.office === ctx.eOld.office) {
        x.office = ctx.eNew.office;
        ch = true;
      }
      if (
        ctx.eNew.project !== ctx.eOld.project &&
        normMg(x.mgmt) === MG_B &&
        (!x.project || x.project === ctx.eOld.project)
      ) {
        x.project = ctx.eNew.project;
        ch = true;
      }
      if (ch) nUp++;
    });
  }
  LS.set("tngt_routemap", S.routeMap);
  await saveRouteSheets();
  saveReg();
  applyRegFromExcel(true);
  applyCompanies();
  const nc = refreshIncidentCoords();
  saveReg();
  saveInc();
  renderAll();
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
    nInc = e0
      ? S.incidents.filter(
          (x) => regLookup(x.route, x.office, kmVal(x)) === findRegOfRow(sh, e0.gk),
        ).length
      : 0;
  routeRowFormView.publish({ isNew, sh, nInc, mapped, others, lab, hdr, row });
}

function closeRouteRow() {
  routeRowFormView.publish(null);

  RRE = { si: -1, ri: -1 };
}

async function saveRouteRow() {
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
    nr[c] = v;
  });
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
  let aff = [];
  if (eOld) {
    const rg = findRegOfRow(sh, eOld.gk);
    if (rg) aff = S.incidents.filter((x) => regLookup(x.route, x.office, kmVal(x)) === rg);
    routeRowRemoveReg(sh, eOld.gk);
  }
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
  if (eNew) {
    S.regDel = S.regDel.filter((k) => k !== eNew.gk);
    LS.set("tngt_regdel", S.regDel);
  }
  closeRouteRow();
  await routeChanged(isNew ? "Đã thêm dòng số liệu tuyến" : "Đã lưu dòng số liệu tuyến", {
    aff,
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
