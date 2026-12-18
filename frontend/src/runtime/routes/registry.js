import { createView } from "../core/view.js";
import { LS, S } from "../core/state.js";
import { markEdited, mk, regKey, regLookup } from "./lookup.js";
import { regEntryFromRow } from "./segments.js";
import { $, kmVal, norm, toast } from "../core/format.js";
import { MG_B, MG_D, normMg } from "../core/constants.js";
import { patchIncident, saveRouteEdit, saveReg } from "../core/persistence.js";
import { renderAll } from "../navigation.js";
import { ensureLibrary } from "../core/libraries.js";

// randomUUID requires HTTPS. getRandomValues also works on a local HTTP network.
function newSegmentId() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.+)$/, "$1-$2-$3-$4-$5");
}

export const registryRowsView = createView();

function applyRegFromExcel(silent, persist = true) {
  const blocked = new Set(S.regDel);
  const existing = new Map();
  for (const r of S.routeReg) {
    if (r.edited) blocked.add(r.origKey);
    const key = regKey(r);
    if (!existing.has(key)) existing.set(key, r);
  }
  let n = 0,
    fl = 0;
  const conf = [];
  S.routeSheets.forEach((sh) => {
    const m = S.routeMap[mk(sh)] || {};
    const G = (k) => (m[k] !== "" && m[k] !== undefined ? m[k] : null);
    if (G("name") === null) return;
    if (
      G("office") === null &&
      G("mgmt") === null &&
      G("project") === null &&
      G("desc") === null &&
      G("unit") === null
    )
      return;
    sh.aoa.slice(sh.headerRow + 1).forEach((r) => {
      const e = regEntryFromRow(sh, m, r);
      if (!e) return;
      const { gk, road, route, office, project, kmFrom: kf, kmTo: kt, len, label: desc } = e,
        mg = e.mgRaw,
        isBranch = !e.main;
      if (blocked.has(gk)) return;
      const ex = existing.get(gk);
      if (ex) {
        let ch = 0;
        if (!ex.project && project && normMg(ex.mgmt) === MG_B) {
          ex.project = project;
          ch++;
        }
        if ((ex.len === null || ex.len === undefined) && len !== null) {
          ex.len = len;
          ch++;
        }
        if (!ex.road && road) {
          ex.road = road;
          ch++;
        }
        if (ch) fl++;
        else if (mg && normMg(ex.mgmt) && mg !== normMg(ex.mgmt) && !conf.some((c) => c.k === gk))
          conf.push({
            k: gk,
            route: ex.route,
            office: ex.office || "",
            km: (kf != null ? kf : "") + (kt != null ? " – " + kt : ""),
            old: normMg(ex.mgmt),
            nw: mg,
          });
        return;
      }
      S.routeReg.push({
        segmentId: newSegmentId(),
        route,
        road,
        office,
        mgmt: mg || MG_D,
        project,
        kmFrom: kf,
        kmTo: kt,
        len,
        label: desc,
        main: !isBranch,
        src: sh.file || "",
      });
      existing.set(gk, S.routeReg.at(-1));
      n++;
    });
  });
  if (!persist) return { n, fl, conf };
  saveReg();
  renderAll();
  if (!silent || n)
    toast(
      n
        ? `Đã thêm ${n} dòng vào danh mục tuyến`
        : "Không có đoạn tuyến mới nào cần thêm (các đoạn đã có được giữ nguyên) – nếu file mới có cột khác, hãy chọn cột ở tab Tuyến đường (Excel)",
    );
  return { n, fl, conf };
}
const nv = (s) => {
  s = String(s ?? "")
    .trim()
    .replace(",", ".");
  return s === "" ? null : isNaN(+s) ? null : +s;
};
let regFilter = { q: "", office: "" },
  regEditing = -1;
/** Áp dụng thay đổi cho 1 dòng danh mục; đồng bộ tên tuyến / dự án sang các vụ TNGT đã nhập thuộc đoạn này */
async function applyRegEdit(i, ch, opts = {}) {
  const r = S.routeReg[i];
  const changed = (key) => Object.hasOwn(ch, key) && ch[key] !== (r[key] ?? (typeof ch[key] === "string" ? "" : null));
  const rename = changed("route");
  const project = changed("project");
  const management = opts.applyMgmt && normMg(ch.mgmt);
  const patches = new Map();
  if (rename || project || management) {
    for (const x of S.incidents) {
      if (regLookup(x.route, x.office, kmVal(x)) !== r) continue;
      if (rename) patchIncident(patches, x, { route: ch.route });
      if (project && normMg(x.mgmt) === MG_B && (!x.project || x.project === r.project))
        patchIncident(patches, x, { project: ch.project });
      if (management) patchIncident(patches, x, { mgmt: management });
    }
  }
  if (Object.keys(ch).some(changed)) {
    markEdited(r);
    Object.assign(r, ch);
  } else if (!patches.size) return null;
  try {
    const pending = saveRouteEdit(patches);
    renderAll();
    await pending;
    return patches.size;
  } catch {
    // The queue already displayed the server error.
    return null;
  }
}

async function setReg(i, k, v) {
  const n = await applyRegEdit(i, { [k]: v });
  if (n === null) return;
  if (n && (k === "route" || k === "project"))
    toast(`Đã cập nhật, đồng bộ ${n} vụ TNGT thuộc đoạn này`);
}

function addReg() {
  openRegEdit(-1);
}

function dupReg(i) {
  const r = Object.assign({}, S.routeReg[i]);
  r.segmentId = newSegmentId();
  delete r.edited;
  delete r.origKey;
  r.src = "";
  r.label = (r.label || "") + " (bản sao)";
  S.routeReg.push(r);
  saveReg();
  renderReg();
  openRegEdit(S.routeReg.length - 1);
}

function delReg(i) {
  const r = S.routeReg[i];
  if (
    !confirm(`Xóa dòng “${r.route}” (${r.office || ""}, Km ${r.kmFrom ?? "?"} – ${r.kmTo ?? "?"})?`)
  )
    return;
  if (r.src) {
    const k = r.origKey || regKey(r);
    if (!S.regDel.includes(k)) {
      S.regDel.push(k);
      LS.set("tngt_regdel", S.regDel);
    }
  }
  S.routeReg.splice(i, 1);
  saveReg();
  renderAll();
  toast("Đã xóa dòng khỏi danh mục tuyến");
}

function clearReg() {
  if (!confirm("Xóa toàn bộ danh mục tuyến?")) return;
  S.routeReg = [];
  S.regDel = [];
  LS.set("tngt_regdel", []);
  saveReg();
  renderAll();
}

function openRegEdit(i) {
  regEditing = i;
  const r =
    i >= 0
      ? S.routeReg[i]
      : {
          route: "",
          road: "",
          office: "III.1",
          mgmt: MG_D,
          project: "",
          kmFrom: null,
          kmTo: null,
          len: null,
          label: "",
          main: true,
          note: "",
        };
  $("rmTitle").textContent =
    i >= 0 ? "Sửa tuyến đường / đoạn tuyến" : "Thêm tuyến đường / đoạn tuyến";
  $("rm-route").value = r.route || "";
  $("rm-road").value = r.road || "";
  $("rm-office").value = r.office || "III.1";
  $("rm-mgmt").value = normMg(r.mgmt) || MG_D;
  $("rm-project").value = r.project || "";
  $("rm-kmFrom").value = r.kmFrom ?? "";
  $("rm-kmTo").value = r.kmTo ?? "";
  $("rm-len").value = r.len ?? "";
  $("rm-label").value = r.label || "";
  $("rm-main").value = r.main === false ? "0" : "1";
  $("rm-note").value = r.note || "";
  $("rm-apply").checked = false;
  const n =
    i >= 0 ? S.incidents.filter((x) => regLookup(x.route, x.office, kmVal(x)) === r).length : 0;
  $("rm-info").textContent =
    i >= 0
      ? `Hiện có ${n} vụ TNGT thuộc đoạn này. Đổi tên tuyến / dự án sẽ tự cập nhật các vụ đó.`
      : "";
  $("regModal").classList.remove("hidden");
}

function closeRegEdit() {
  $("regModal").classList.add("hidden");
  regEditing = -1;
}

async function saveRegEdit() {
  const route = $("rm-route").value.trim();
  if (!route) {
    toast("Vui lòng nhập tên tuyến đường");
    return;
  }
  const kf = nv($("rm-kmFrom").value),
    kt = nv($("rm-kmTo").value),
    len = nv($("rm-len").value);
  const ch = {
    route,
    road: $("rm-road").value.trim() || route,
    office: $("rm-office").value,
    mgmt: $("rm-mgmt").value,
    project: $("rm-project").value.trim(),
    kmFrom: kf,
    kmTo: kt,
    len,
    label: $("rm-label").value.trim(),
    main: $("rm-main").value === "1",
    note: $("rm-note").value.trim(),
  };
  let n = 0;
  if (regEditing >= 0) {
    const r = S.routeReg[regEditing];
    if (ch.road === (r.road || r.route)) delete ch.road;
    if (ch.main === (r.main !== false)) delete ch.main;
    if (ch.office === (r.office || "III.1")) delete ch.office;
    if (ch.mgmt === (normMg(r.mgmt) || MG_D) && !$("rm-apply").checked) delete ch.mgmt;
    const pending = applyRegEdit(regEditing, ch, { applyMgmt: $("rm-apply").checked });
    closeRegEdit();
    n = await pending;
    if (n === null) return;
  } else {
    S.routeReg.push(Object.assign({ src: "", segmentId: newSegmentId() }, ch));
    const pending = saveRouteEdit(new Map());
    closeRegEdit();
    renderAll();
    await pending;
  }
  toast(`Đã lưu thay đổi${n ? ` – đồng bộ ${n} vụ TNGT` : ""}`);
}

async function exportReg() {
  if (!(await ensureLibrary("excel"))) return;
  const rows = S.routeReg.map((r, i) => ({
    STT: i + 1,
    "Văn phòng": r.office,
    "Tuyến chung": r.road || r.route,
    "Tên tuyến đường": r.route,
    "Hình thức quản lý": normMg(r.mgmt) || r.mgmt,
    "Dự án / Nhà đầu tư": r.project || "",
    "Km từ": r.kmFrom,
    "Km đến": r.kmTo,
    "Dài (km)": r.len,
    "Tên đoạn": r.label || "",
    "Tính vào chiều dài": r.main === false ? "Không" : "Có",
    "Ghi chú": r.note || "",
  }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), "Danh mục tuyến");
  XLSX.writeFile(wb, "danh_muc_tuyen_duong.xlsx");
}

function renderReg() {
  const q = norm(regFilter.q),
    idx = S.routeReg
      .map((r, i) => i)
      .filter((i) => {
        const r = S.routeReg[i];
        if (regFilter.office && r.office !== regFilter.office) return false;
        return !q || norm([r.route, r.road, r.project, r.label, r.company].join(" ")).includes(q);
      });
  registryRowsView.publish({
    total: S.routeReg.length,
    rows: idx.map((index) => ({ index, record: S.routeReg[index] })),
  });
}

export {
  addReg,
  applyRegFromExcel,
  clearReg,
  closeRegEdit,
  delReg,
  dupReg,
  exportReg,
  nv,
  openRegEdit,
  regFilter,
  renderReg,
  saveRegEdit,
  setReg,
};
