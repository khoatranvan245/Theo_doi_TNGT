import { createView } from "../core/view.js";
import { BD_LABEL, GRP_SHORT, MG_B } from "../core/constants.js";
import { S } from "../core/state.js";
import { commitShared } from "../core/shared.js";
import { $, autoNarrative, fmtDT, fmtKm, fmtKmV, toast } from "../core/format.js";
import { loadSettingsForm } from "../settings.js";
import { renderAll } from "../navigation.js";
import { saveInc } from "../core/persistence.js";
import { mgOf, mgText, projOf } from "../routes/lookup.js";
import { suggestions } from "../analytics/alerts.js";
import { ensureLibrary } from "../core/libraries.js";
import { currentSpots, filtered } from "../analytics/filters.js";
import { botData } from "../analytics/groups.js";
import { excludedIncidents } from "../analytics/classification.js";
import { H_STATUS } from "./handlingOptions.js";

export const spotCriteriaView = createView();
export const spotSummaryView = createView();
export const spotRowsView = createView();
export const excludedIncidentsView = createView();

async function setSegLen(v) {
  const settings = structuredClone(S.settings);
  settings.cfg.segLen = parseFloat(v) === 0.5 ? 0.5 : 1;
  if (!(await commitShared({ settings }))) {
    $("bSegLen").value = String(S.settings.cfg.segLen);
    return;
  }
  loadSettingsForm();
  renderAll();
}

async function setInfra(id, v) {
  const i = S.incidents.find((x) => x.id === id);
  if (!i) return;
  const previous = i.infraCause;
  i.infraCause = v;
  try {
    await saveInc({ action: "update", data: i });
  } catch {
    i.infraCause = previous;
    renderAll();
    return;
  }
  renderAll();
  toast(v === "no" ? "Đã loại vụ khỏi phân loại (không do kết cấu hạ tầng)" : "Đã cập nhật");
}
/* ---- Theo dõi xử lý (Điều 15) ---- */

let lastSpots = [],
  handlingIdx = -1;

function setLastSpots(spots) {
  lastSpots = spots;
}

function findHandling(x) {
  return S.handling.find(
    (h) =>
      h.office === x.office &&
      h.route === x.route &&
      h.kmTo >= x.kmFrom - 0.3 &&
      h.kmFrom <= Math.max(x.kmTo, x.kmFrom) + 0.3,
  );
}

function respHint(x) {
  const i = x.items[0];
  if (mgOf(i) === MG_B)
    return `Doanh nghiệp dự án / BOT${projOf(i) ? ": " + projOf(i) : ""} – xử lý kịp thời (điểm c khoản 3 Điều 15)`;
  return x.type === BD_LABEL
    ? "Quốc lộ: Cục Đường bộ Việt Nam quyết định chuẩn bị đầu tư / báo cáo kinh tế kỹ thuật; Khu QLĐB III đề xuất (điểm a khoản 3 Điều 15)"
    : "Đề nghị cơ quan có thẩm quyền phê duyệt kế hoạch bảo trì, cho phép chuẩn bị đầu tư dự án sửa chữa đột xuất (khoản 4 Điều 15)";
}

function openHandle(k) {
  const x = lastSpots[k];
  if (!x) return;
  handlingIdx = k;
  const h = findHandling(x) || {};
  $("hm-title").textContent =
    `${x.type}: ${x.route} ${fmtKmV(x.kmFrom)} – ${fmtKmV(Math.max(x.kmTo, x.kmFrom))} (${x.office})`;
  $("hm-status").value = h.status || H_STATUS[0];
  $("hm-resp").value = h.resp || respHint(x);
  $("hm-kn").value = h.kn || "";
  $("hm-solution").value = h.solution || suggestions(x.items).join("; ");
  $("hm-deadline").value = h.deadline || "";
  $("hm-note").value = h.note || "";
  for (const input of $("hm-steps").querySelectorAll("input[data-s]"))
    input.checked = Boolean(h.steps?.[input.dataset.s]);
  $("handleModal").classList.remove("hidden");
}

function closeHandle() {
  $("handleModal").classList.add("hidden");
}

async function saveHandle() {
  const x = lastSpots[handlingIdx];
  if (!x) return;
  const steps = {};
  document.querySelectorAll("#hm-steps input").forEach((c) => (steps[c.dataset.s] = c.checked));
  const rec = {
    office: x.office,
    route: x.route,
    kmFrom: x.kmFrom,
    kmTo: Math.max(x.kmTo, x.kmFrom),
    type: x.type,
    status: $("hm-status").value,
    resp: $("hm-resp").value.trim(),
    kn: $("hm-kn").value.trim(),
    solution: $("hm-solution").value.trim(),
    deadline: $("hm-deadline").value,
    note: $("hm-note").value.trim(),
    steps,
    updated: new Date().toISOString(),
  };
  const ex = findHandling(x);
  const handling = ex ? S.handling.map((h) => (h === ex ? rec : h)) : [...S.handling, rec];
  if (!(await commitShared({ handling }))) return;
  closeHandle();
  renderAll();
  toast("Đã lưu theo dõi xử lý");
}
/** Hồ sơ xác định điểm hay xảy ra TNGT / điểm tiềm ẩn (khoản 4 Điều 14): bảng thống kê có lý trình, số vụ, thiệt hại, đánh giá nguyên nhân, kiến nghị sơ bộ giải pháp */
async function exportDossier(k) {
  if (!(await ensureLibrary("excel"))) return;
  const spots =
    k === "all" ? currentSpots() : k === "B" ? botData().spots : [lastSpots[k]].filter(Boolean);
  if (!spots.length) {
    toast("Chưa có điểm nào để xuất");
    return;
  }
  const wb = XLSX.utils.book_new(),
    uniq = (a) => [...new Set(a.filter(Boolean))];
  const rows = spots.map((x, i) => {
    const h = findHandling(x) || {};
    return {
      STT: i + 1,
      "Phân loại": x.type,
      "Văn phòng QLĐB": x.office,
      "Nhóm quản lý": GRP_SHORT[x.grp],
      "Đơn vị quản lý tuyến": mgText(x.items[0]),
      "Tuyến đường": x.route,
      "Từ lý trình": fmtKmV(x.kmFrom),
      "Đến lý trình": fmtKmV(Math.max(x.kmTo, x.kmFrom)),
      "Số vụ TNGT": x.tn,
      "Số vụ có người chết": x.deathCases,
      "Số vụ va chạm": x.collisions,
      "Số người chết": x.deaths,
      "Số người bị thương": x.injured,
      "Thiệt hại kết cấu hạ tầng": uniq(
        x.items.map((i) => (i.roadDamage && i.roadDamage !== "0" ? i.roadDamage : "")),
      ).join("; "),
      "Thiệt hại phương tiện": uniq(
        x.items.map((i) => (i.vehicleDamage && i.vehicleDamage !== "0" ? i.vehicleDamage : "")),
      ).join("; "),
      "Đánh giá nguyên nhân (sơ bộ)": uniq(x.items.map((i) => i.assessment || i.cause)).join("; "),
      "Kiến nghị sơ bộ giải pháp khắc phục": h.solution || suggestions(x.items).join("; "),
      "Điều kiện đạt (Điều 14)": x.rules.join("; "),
      "Kiến nghị của công an / tổ chức, cá nhân": h.kn || "",
      "Trạng thái xử lý": h.status || H_STATUS[0],
      "Đơn vị chịu trách nhiệm xử lý": h.resp || respHint(x),
      "Thời hạn hoàn thành": h.deadline || "",
      "Sơ đồ khu vực / ảnh chụp": "(đính kèm hồ sơ)",
    };
  });
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), "Bảng thống kê (Đ14.4)");
  const det = [];
  spots.forEach((x, i) =>
    x.items
      .slice()
      .sort((a, b) => a.datetime.localeCompare(b.datetime))
      .forEach((v) =>
        det.push({
          "Điểm số": i + 1,
          "Đơn vị quản lý tuyến": mgText(v),
          "Tuyến đường": v.route,
          "Lý trình": fmtKm(v.km, v.m),
          "Thời gian": fmtDT(v.datetime),
          "Số người chết": v.deaths,
          "Số người bị thương": v.injured,
          "Loại phương tiện": v.vehicles,
          "Thiệt hại kết cấu hạ tầng": v.roadDamage || "",
          "Thiệt hại phương tiện": v.vehicleDamage || "",
          "Nguyên nhân do kết cấu hạ tầng":
            v.infraCause === "yes" ? "Có" : v.infraCause === "no" ? "Không" : "Chưa xác định",
          "Diễn biến": v.narrative || autoNarrative(v),
        }),
      ),
  );
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(det), "Chi tiết các vụ TNGT");
  XLSX.writeFile(
    wb,
    k === "all"
      ? "ho_so_diem_hay_xay_ra_TNGT.xlsx"
      : k === "B"
        ? "ho_so_diem_BOT_DNDA.xlsx"
        : "ho_so_diem_" + spots[0].route.replace(/[^\w]+/g, "_") + ".xlsx",
  );
}

function renderBlack() {
  const cfg = S.settings.cfg;
  $("bSegLen").value = String(cfg.segLen);
  spotCriteriaView.publish({ cfg });
  const base = filtered({ noDate: true });
  const b = currentSpots();
  lastSpots = b;
  const segTxt = cfg.segLen === 0.5 ? "500 m" : "1.000 m";
  const nBD = b.filter((x) => x.type === BD_LABEL).length,
    done = b.filter((x) => {
      const h = findHandling(x);
      return h && h.status === H_STATUS[4];
    }).length;
  spotSummaryView.publish({ nBD, b, done });
  spotRowsView.publish({ b, segTxt });
  const ex = excludedIncidents(base);
  excludedIncidentsView.publish({ ex });
}

export {
  H_STATUS,
  closeHandle,
  exportDossier,
  findHandling,
  lastSpots,
  openHandle,
  renderBlack,
  saveHandle,
  setInfra,
  setLastSpots,
  setSegLen,
};
