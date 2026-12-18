import { createView } from "../core/view.js";
import { preloadRoutes } from "../../data/preload.js";
import { LS, S, idb } from "../core/state.js";
import { OFFICES } from "../core/constants.js";
import { $, norm, toast } from "../core/format.js";
import { UNK_ROUTE } from "./summaryActions.js";
import { saveInc, saveReg } from "../core/persistence.js";
import { saveRouteSettings } from "../core/shared.js";
import { PRELOAD_VER, loadPreload, saveRouteSheets } from "../excel/importRoutes.js";
import { renderAll } from "../navigation.js";

export const routeCleanupView = createView();

/* ============ XÓA TOÀN BỘ THÔNG TIN TUYẾN ĐƯỜNG CỦA CÁC VĂN PHÒNG ĐỂ CẬP NHẬT LẠI (có thùng rác để khôi phục) ============ */
function openRouteWipe() {
  const nInc = S.incidents.filter((i) => !i.demo).length,
    offs =
      OFFICES.map((o) => [o, S.routeReg.filter((r) => r.office === o).length])
        .filter((x) => x[1])
        .map((x) => `${x[0]}: ${x[1]} đoạn`)
        .join(" · ") || "(chưa có)";
  routeCleanupView.publish({ nInc, offs });
}

function closeRouteWipe() {
  routeCleanupView.publish(null);
}

async function routeWipe() {
  if (norm($("rtwConfirm").value) !== "xoa") {
    alert("Hãy gõ chữ XÓA vào ô xác nhận để tiếp tục.");
    return;
  }
  const incToo = $("rtwInc").checked,
    trash = {
      when: Date.now(),
      sheets: S.routeSheets,
      map: S.routeMap,
      reg: S.routeReg,
      regDel: S.regDel,
      companies: S.companies,
      rules: {
        routeFix: S.settings.routeFix,
        routeAlias: S.settings.routeAlias,
        deleted: S.settings.deletedRouteFiles,
      },
      incRoutes: incToo ? S.incidents.filter((i) => !i.demo).map((i) => [i.id, i.route]) : null,
    };
  try {
    await idb.set("routeTrash", JSON.parse(JSON.stringify(trash)));
    LS.set("tngt_route_trash", trash.when);
  } catch (e) {
    if (!confirm("Không lưu được bản khôi phục. Vẫn xóa?")) return;
  }
  const n = {
    sheets: S.routeSheets.length,
    reg: S.routeReg.length,
    comp: S.companies.length,
  };
  S.routeSheets = [];
  S.routeMap = {};
  S.routeReg = [];
  S.regDel = [];
  S.companies = [];
  delete S.settings.routeFix;
  delete S.settings.routeAlias;
  S.settings.deletedRouteFiles = [];
  saveReg();
  LS.set("tngt_routemap", {});
  LS.set("tngt_regdel", []);
  LS.set("tngt_companies", []);
  saveRouteSettings();
  await idb.del("routeSheets");
  if (incToo) {
    S.incidents.forEach((i) => {
      if (!i.demo) i.route = UNK_ROUTE;
    });
    saveInc();
  }
  LS.set("tngt_preload_ver", PRELOAD_VER);
  closeRouteWipe();
  renderAll();
  toast(
    `Đã xóa thông tin tuyến đường: ${n.sheets} sheet, ${n.reg} đoạn danh mục, ${n.comp} DNDA${incToo ? "; tên tuyến trong các vụ TNGT" : ""}. Có thể nạp lại số liệu tuyến mới.`,
  );
}

async function routeWipeRestore() {
  const t = await idb.get("routeTrash");
  if (!t) {
    toast("Không có thông tin tuyến đường nào để khôi phục");
    return;
  }
  if (
    !confirm(
      "Khôi phục thông tin tuyến đường đã xóa lần gần nhất? (số liệu tuyến, danh mục tuyến, DNDA hiện có sẽ bị thay thế)",
    )
  )
    return;
  S.routeSheets = t.sheets || [];
  S.routeMap = t.map || {};
  S.routeReg = t.reg || [];
  S.regDel = t.regDel || [];
  S.companies = t.companies || [];
  if (t.rules) {
    if (t.rules.routeFix) S.settings.routeFix = t.rules.routeFix;
    if (t.rules.routeAlias) S.settings.routeAlias = t.rules.routeAlias;
    S.settings.deletedRouteFiles = t.rules.deleted || [];
  }
  if (t.incRoutes) {
    const m = new Map(t.incRoutes);
    S.incidents.forEach((i) => {
      if (m.has(i.id)) i.route = m.get(i.id);
    });
    saveInc();
  }
  saveReg();
  LS.set("tngt_routemap", S.routeMap);
  LS.set("tngt_regdel", S.regDel);
  LS.set("tngt_companies", S.companies);
  saveRouteSettings();
  await saveRouteSheets();
  await idb.del("routeTrash");
  LS.set("tngt_route_trash", 0);
  renderAll();
  toast("Đã khôi phục thông tin tuyến đường");
}

function renderRouteWipeRestoreButton() {
  const btn = $("rtwRestoreBtn");
  if (btn) btn.style.display = LS.get("tngt_route_trash", 0) ? "inline-block" : "none";
}

function reloadPreloadBtn() {
  if (!preloadRoutes.length) {
    toast(
      "Phần mềm không còn số liệu tuyến có sẵn – hãy nạp file số liệu tuyến mới (ô chọn tệp bên cạnh).",
    );
    return;
  }
  S.settings.deletedRouteFiles = [];
  saveRouteSettings();
  if (loadPreload()) {
    renderAll();
    toast("Đã nạp lại số liệu tuyến có sẵn");
  }
}

export { closeRouteWipe, openRouteWipe, renderRouteWipeRestoreButton, routeWipe, routeWipeRestore };
