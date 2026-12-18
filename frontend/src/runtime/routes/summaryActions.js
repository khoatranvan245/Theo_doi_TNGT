import { createView } from "../core/view.js";
import { S } from "../core/state.js";
import { isJunkRoute, mgOf, mk, projOf, regLookup, renameRoute, routeInfo } from "./lookup.js";
import { findRegOfRow, regEntryFromRow, routeRowRemoveReg, rowIdKey } from "./segments.js";
import { ensureExcelData } from "../excel/load.js";
import { $, kmVal, norm } from "../core/format.js";
import { saveRouteSettings } from "../core/shared.js";
import { routeChanged } from "./editor.js";
import { MG_B, MG_D } from "../core/constants.js";
import { patchIncident, saveInc } from "../core/persistence.js";

export const routeChangeView = createView();

const regRoadMap = () => {
  const m = new Map();
  S.routeReg.forEach((r) => {
    const k = (r.office || "Chưa xác định") + "|" + r.route;
    if (!m.has(k)) m.set(k, r.road || r.route);
  });
  return m;
};
/* ============ SỬA / XÓA TUYẾN CHUNG TRÊN BẢNG “TOÀN CẢNH TNGT THEO TUYẾN CHUNG”: số liệu vụ TNGT được giữ nguyên, các mục khác tự cập nhật ============ */
const UNK_ROUTE = "Chưa xác định tuyến";

/** Dữ liệu thuộc một dòng “tuyến chung” (Văn phòng + tuyến chính) */
function pMembers(office, road) {
  const rm = regRoadMap(),
    regs = S.routeReg.filter(
      (r) => (r.office || "Chưa xác định") === office && (r.road || r.route) === road,
    ),
    rows = [];
  const incs = S.incidents.filter((i) => {
    if (i.demo) return false;
    const ri = routeInfo(i);
    return ri.office === office && (rm.get(ri.office + "|" + ri.route) || ri.route) === road;
  });
  S.routeSheets.forEach((sh, si) => {
    const m = S.routeMap[mk(sh)] || {};
    sh.aoa.forEach((row, ri) => {
      if (ri <= sh.headerRow) return;
      const e = regEntryFromRow(sh, m, row);
      if (e && (e.office || "Chưa xác định") === office && (e.road || e.route) === road)
        rows.push({ si, ri, e });
    });
  });
  return { regs, incs, rows };
}

async function editRoadDash(t) {
  if (!(await ensureExcelData("sheets"))) return;

  if (!t) return;
  const m = pMembers(t.office, t.road);
  RDM = { mode: "pedit", t };
  rdOpen({ ...RDM, m });
  setTimeout(() => {
    const e = $("rdNew");
    if (e) {
      e.focus();
      e.select();
    }
  }, 30);
}

function renameRules(oldName, newName, replacements = {}) {
  let changed = false;
  function rename(record, key) {
    const name = record[key];
    const next = name === oldName ? newName : Object.hasOwn(replacements, name) && replacements[name];
    if (next && next !== name) {
      record[key] = next;
      changed = true;
    }
  }
  for (const rule of Object.values(S.settings.routeFix || {})) rename(rule, "route");
  const aliases = S.settings.routeAlias || {};
  for (const key of Object.keys(aliases)) rename(aliases, key);
  return changed;
}

async function applyRoadRename() {
  if (!RDM || RDM.mode !== "pedit") return;
  const { office, road } = RDM.t,
    nn = String($("rdNew").value || "")
      .replace(/\s+/g, " ")
      .trim();
  if (!nn || isJunkRoute(nn) || nn.length > 160) {
    alert("Tên tuyến không hợp lệ.");
    return;
  }
  if (/[()]/.test(nn)) {
    alert(
      "Tên tuyến không nên có dấu ngoặc đơn ( ) vì phần trong ngoặc dùng để ghi chú đoạn BOT / doanh nghiệp dự án. Hãy bỏ dấu ngoặc.",
    );
    return;
  }
  if (nn === road) {
    closeRd();
    return;
  }
  const m = pMembers(office, road),
    rmap = {},
    nr = norm(renameRoute(road));
  let nSheet = 0,
    nInc = 0;
  m.rows.forEach(({ si, ri, e }) => {
    const sh = S.routeSheets[si],
      mp = S.routeMap[mk(sh)] || {},
      row = sh.aoa[ri],
      oldId = rowIdKey(sh, row),
      dc = +mp.desc,
      nc = mp.name !== undefined && mp.name !== "" && mp.name !== null ? +mp.name : dc;
    const repl = (txt) => {
      const t = String(txt ?? "").normalize("NFC");
      if (t.startsWith(e.road)) return nn + t.slice(e.road.length);
      const par = (t.match(/\([^()]*\)/g) || []).join(" ");
      return nn + (par ? " " + par : "");
    };
    if (nc === dc) {
      row[dc] = repl(row[dc]);
    } else {
      row[nc] = nn;
      if (mp.desc !== undefined && mp.desc !== "" && !isNaN(dc)) row[dc] = repl(row[dc]);
    }
    const eNew = regEntryFromRow(sh, mp, row),
      rg = findRegOfRow(sh, e.gk),
      idNew = rowIdKey(sh, row);
    if (eNew) {
      rmap[e.route] = eNew.route;
      if (rg) {
        rg.road = eNew.road;
        rg.route = eNew.route;
        rg.label = eNew.label;
        if (rg.origKey) rg.origKey = eNew.gk;
      }
    }
    sh.superseded = sh.superseded || [];
    if (oldId && oldId !== idNew && !sh.superseded.includes(oldId)) sh.superseded.push(oldId);
    sh.merged = true;
    nSheet++;
  });
  S.routeReg
    .filter((r) => (r.office || "Chưa xác định") === office && (r.road || r.route) === road)
    .forEach((r) => {
      // đoạn danh mục không gắn với dòng file
      const fix = (s) => (String(s || "").startsWith(road) ? nn + String(s).slice(road.length) : s);
      if (r.road) {
        r.road = nn;
        if (String(r.route).startsWith(road)) {
          rmap[r.route] = fix(r.route);
          r.route = fix(r.route);
        }
        if (r.label) r.label = fix(r.label);
      } else {
        rmap[r.route] = nn;
        r.route = nn;
        if (r.label) r.label = fix(r.label);
      }
    });
  const targets = new Set([nn, ...Object.values(rmap)]);
  const patches = new Map();
  m.incs.forEach((i) => {
    const route = norm(renameRoute(i.route)) === nr ? nn : rmap[i.route];
    if (route && route !== i.route) {
      patchIncident(patches, i, { route });
      nInc++;
    }
  });
  const settingsChanged = renameRules(road, nn, rmap);
  closeRd();
  await routeChanged(
    `Đã đổi tên tuyến “${road}” → “${nn}”: ${nSheet} dòng số liệu tuyến, ${m.regs.length} đoạn danh mục, ${nInc} vụ TNGT (số liệu giữ nguyên)`,
    { patches, settingsChanged, matches: i => patches.has(i.id) || targets.has(i.route) },
  );
}

async function delRoadDash(t, roads) {
  if (!(await ensureExcelData("sheets"))) return;

  if (!t) return;
  const m = pMembers(t.office, t.road),
    others = [
      ...new Set(
        roads.filter((x) => x.office === t.office && x.road !== t.road).map((x) => x.road),
      ),
    ].sort((a, b) => a.localeCompare(b, "vi"));
  RDM = { mode: "pdel", t };
  rdOpen({ ...RDM, m, others });
}

async function applyRoadDelete() {
  if (!RDM || RDM.mode !== "pdel") return;
  const { office, road } = RDM.t,
    tg = $("pdTarget") ? $("pdTarget").value : "",
    m = pMembers(office, road);
  const keep = m.incs.map((i) => ({ i, mg: mgOf(i), pj: projOf(i) })),
    n = { rows: 0, regs: m.regs.length, incs: keep.length },
    bySheet = {}; // ghi lại phân loại TRƯỚC khi xóa số liệu tuyến
  m.rows.forEach((x) => {
    (bySheet[x.si] = bySheet[x.si] || []).push(x);
  });
  Object.keys(bySheet).forEach((si) => {
    const sh = S.routeSheets[+si];
    sh.deleted = sh.deleted || [];
    bySheet[si]
      .sort((a, b) => b.ri - a.ri)
      .forEach(({ ri, e }) => {
        const id = rowIdKey(sh, sh.aoa[ri]);
        sh.aoa.splice(ri, 1);
        if (id && !sh.deleted.includes(id)) sh.deleted.push(id);
        routeRowRemoveReg(sh, e.gk);
        n.rows++;
      });
    sh.merged = true;
  });
  S.routeReg = S.routeReg.filter(
    (r) => !((r.office || "Chưa xác định") === office && (r.road || r.route) === road),
  );
  const patches = new Map();
  keep.forEach(({ i, mg, pj }) => {
    patchIncident(patches, i, { route: tg || UNK_ROUTE });
    if (mg === MG_D || mg === MG_B) patchIncident(patches, i, { mgmt: mg });
    if (mg === MG_B && pj) patchIncident(patches, i, { project: pj });
  });
  const R = S.settings.routeFix || {};
  Object.keys(R).forEach((k) => {
    if (R[k].route === road) delete R[k];
  });
  saveRouteSettings();
  closeRd();
  await routeChanged(
    `Đã xóa tên tuyến “${road}”: ${n.rows} dòng số liệu tuyến, ${n.regs} đoạn danh mục; ${n.incs} vụ TNGT được giữ nguyên${n.incs ? ` và chuyển sang “${tg || UNK_ROUTE}”` : ""}`,
    { patches },
  );
}

/* ============ SỬA / XÓA TÊN TUYẾN NGAY TRÊN BẢNG TỔNG QUAN: các mục khác (số liệu tuyến, Danh mục tuyến, vụ TNGT, bộ lọc, báo cáo) tự cập nhật theo ============ */
let RDM = null;

/** Dữ liệu thuộc một dòng trên Tổng quan (Văn phòng + tên tuyến) – cùng cách gom như bảng thống kê */
function rdMembers(office, route) {
  const regs = S.routeReg.filter(
    (r) => (r.office || "Chưa xác định") === office && r.route === route,
  );
  const incs = S.incidents.filter((i) => {
    if (i.demo) return false;
    const reg = regLookup(i.route, i.office, kmVal(i));
    return (i.office || "Chưa xác định") === office && (reg ? reg.route : i.route) === route;
  });
  const rows = [];
  S.routeSheets.forEach((sh, si) => {
    const m = S.routeMap[mk(sh)] || {};
    sh.aoa.forEach((row, ri) => {
      if (ri <= sh.headerRow) return;
      const e = regEntryFromRow(sh, m, row);
      if (e && (e.office || "Chưa xác định") === office && e.route === route)
        rows.push({ si, ri, e });
    });
  });
  return { regs, incs, rows };
}

function rdOpen(data) {
  routeChangeView.publish(data);
}

function closeRd() {
  routeChangeView.publish(null);

  RDM = null;
}

async function editRouteDash(t) {
  if (!(await ensureExcelData("sheets"))) return;

  if (!t) return;
  const m = rdMembers(t.office, t.route);
  RDM = { mode: "edit", t };
  rdOpen({ ...RDM, m });
  setTimeout(() => {
    const e = $("rdNew");
    if (e) {
      e.focus();
      e.select();
    }
  }, 30);
}

async function applyRouteRename() {
  if (!RDM || RDM.mode !== "edit") return;
  const { office, route } = RDM.t,
    nn = String($("rdNew").value || "")
      .replace(/\s+/g, " ")
      .trim();
  if (!nn || isJunkRoute(nn) || nn.length > 160) {
    alert("Tên tuyến không hợp lệ.");
    return;
  }
  if (/[()]/.test(nn)) {
    alert(
      "Tên tuyến không nên có dấu ngoặc đơn ( ) vì phần trong ngoặc dùng để ghi chú đoạn BOT / doanh nghiệp dự án. Hãy bỏ dấu ngoặc.",
    );
    return;
  }
  if (nn === route) {
    closeRd();
    return;
  }
  const m = rdMembers(office, route);
  let nSheet = 0;
  m.rows.forEach(({ si, ri, e }) => {
    const sh = S.routeSheets[si],
      mp = S.routeMap[mk(sh)] || {},
      col = +mp.desc,
      row = sh.aoa[ri],
      oldId = rowIdKey(sh, row),
      old = String(row[col] ?? ""),
      par = (old.match(/\([^()]*\)/g) || []).join(" ");
    row[col] = nn + (par ? " " + par : "");
    if (
      mp.name !== undefined &&
      mp.name !== "" &&
      +mp.name !== col &&
      norm(String(row[+mp.name] || "")) === norm(e.road) &&
      norm(e.road) === norm(route)
    )
      row[+mp.name] = nn;
    const eNew = regEntryFromRow(sh, mp, row),
      rg = findRegOfRow(sh, e.gk),
      idNew = rowIdKey(sh, row);
    if (rg && eNew) {
      rg.route = eNew.route;
      rg.road = eNew.road;
      rg.label = eNew.label;
      if (rg.origKey) rg.origKey = eNew.gk;
    }
    sh.superseded = sh.superseded || [];
    if (oldId && oldId !== idNew && !sh.superseded.includes(oldId)) sh.superseded.push(oldId);
    sh.merged = true;
    nSheet++;
  });
  m.regs.forEach((r) => {
    if (r.route === route) {
      r.route = nn;
      if (r.label && String(r.label).startsWith(route))
        r.label = nn + String(r.label).slice(route.length);
    }
  });
  const patches = new Map();
  let nInc = 0;
  S.incidents.forEach((i) => {
    if (!i.demo && i.route === route && (i.office || "Chưa xác định") === office) {
      patchIncident(patches, i, { route: nn });
      nInc++;
    }
  });
  const settingsChanged = renameRules(route, nn);
  closeRd();
  await routeChanged(
    `Đã đổi tên tuyến “${route}” → “${nn}”: ${nSheet} dòng số liệu tuyến, ${m.regs.length} đoạn danh mục, ${nInc} vụ TNGT`,
    { patches, settingsChanged, matches: i => patches.has(i.id) || i.route === nn },
  );
}

async function delRouteDash(t) {
  if (!(await ensureExcelData("sheets"))) return;

  if (!t) return;
  const m = rdMembers(t.office, t.route),
    hasRoute = m.rows.length || m.regs.length;
  RDM = { mode: "del", t };
  rdOpen({ ...RDM, m, hasRoute });
}

async function applyRouteDelete() {
  if (!RDM || RDM.mode !== "del") return;
  const { office, route } = RDM.t,
    sel = document.querySelector("input[name=rdMode]:checked");
  if (!sel) {
    closeRd();
    return;
  }
  const mode = sel.value,
    m = rdMembers(office, route);
  const n = { rows: 0, regs: 0, incs: 0 },
    bySheet = {};
  m.rows.forEach((x) => {
    (bySheet[x.si] = bySheet[x.si] || []).push(x);
  });
  Object.keys(bySheet).forEach((si) => {
    const sh = S.routeSheets[+si];
    sh.deleted = sh.deleted || [];
    bySheet[si]
      .sort((a, b) => b.ri - a.ri)
      .forEach(({ ri, e }) => {
        const id = rowIdKey(sh, sh.aoa[ri]);
        sh.aoa.splice(ri, 1);
        if (id && !sh.deleted.includes(id)) sh.deleted.push(id);
        routeRowRemoveReg(sh, e.gk);
        n.rows++;
      });
    sh.merged = true;
  });
  if (mode === "keep" || mode === "all") {
    const before = S.routeReg.length;
    S.routeReg = S.routeReg.filter(
      (r) => !((r.office || "Chưa xác định") === office && r.route === route),
    );
    n.regs = m.regs.length;
  }
  if (mode === "all") {
    const ids = new Set(m.incs.map((i) => i.id));
    S.incidents = S.incidents.filter((i) => !ids.has(i.id));
    n.incs = ids.size;
    saveInc();
  }
  const R = S.settings.routeFix || {};
  Object.keys(R).forEach((k) => {
    if (R[k].route === route) delete R[k];
  });
  saveRouteSettings();
  closeRd();
  await routeChanged(
    `Đã xóa tuyến “${route}”: ${n.rows} dòng số liệu tuyến, ${n.regs} đoạn danh mục${mode === "all" ? `, ${n.incs} vụ TNGT` : " (giữ lại các vụ TNGT)"}`,
  );
}

export {
  UNK_ROUTE,
  applyRoadDelete,
  applyRoadRename,
  applyRouteDelete,
  applyRouteRename,
  closeRd,
  delRoadDash,
  delRouteDash,
  editRoadDash,
  editRouteDash,
};
