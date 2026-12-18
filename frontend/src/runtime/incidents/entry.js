import { incidentEditView } from "./details.js";
import { notifyUser } from "../core/feedback.js";
import { $ as byId, norm, pad, toast, uid } from "../core/format.js";
import { LEVELS, normMg } from "../core/constants.js";
import { suggestLevel } from "./kind.js";
import { regLookup, renameRoute } from "../routes/lookup.js";
import { computeCoords, findRoute } from "../routes/geometry.js";
import { S, backendWriteQueue, connection } from "../core/state.js";
import { IS_EMPLOYEE, IS_GUEST } from "../core/access.js";
import { loadBackendData } from "../core/shared.js";
import { invalidateAnalytics } from "../analytics/filters.js";
import { gsPost } from "../core/api.js";
import { saveInc } from "../core/persistence.js";
import { renderAll } from "../navigation.js";

/* ============ NHẬP / SỬA / XÓA ============ */
function editIncident(id) {
  const incident = S.incidents.find((item) => item.id === id);
  if (incident && !IS_GUEST && !IS_EMPLOYEE) incidentEditView.publish(incident);
}

// The entry tab remains mounted while the editor is open.
export function createIncidentForm(incident = null) {
  const editingId = incident?.id;
  const fieldId = (id) => incident ? "edit-" + id : id;
  const $ = (id) => byId(fieldId(id));
  const messageId = incident ? "editMsg" : "entryMsg";
  const warn = (text) => incident ? notifyUser(messageId, text, "text-red-700") : toast(text);
  let levelTouched = false;

  function initForm() {
    ["e-deaths", "e-injured"].forEach((id) =>
      $(id).addEventListener("input", () => {
        if (!levelTouched)
          $("e-level").value = suggestLevel(+$("e-deaths").value || 0, +$("e-injured").value || 0);
      }),
    );
    $("e-level").addEventListener("change", () => (levelTouched = true));
    const autoReg = () => {
      const kk = parseFloat($("e-km").value);
      const r = regLookup(
        $("e-route").value,
        $("e-office").value,
        isNaN(kk) ? null : kk + (parseInt($("e-m").value, 10) || 0) / 1000,
      );
      if (r) {
        if (r.mgmt && !$("e-mgmt").dataset.touched) $("e-mgmt").value = normMg(r.mgmt);
        if (r.project && !$("e-project").value) $("e-project").value = r.project;
      }
    };
    $("e-mgmt").addEventListener("change", () => ($("e-mgmt").dataset.touched = "1"));
    $("e-office").addEventListener("change", autoReg);
    $("e-km").addEventListener("change", () => {
      if (!$("e-mgmt").dataset.touched) {
        $("e-project").value = "";
      }
      autoReg();
    });
    $("e-route").addEventListener("change", () => {
      const r = findRoute($("e-route").value);
      if (r) $("e-routeType").value = r.type;
      const nn = norm(renameRoute($("e-route").value));
      const offs = [
        ...new Set(
          S.routeReg
            .filter((x) => norm(x.route) === nn || norm(x.road || "") === nn)
            .map((x) => x.office)
            .filter(Boolean),
        ),
      ];
      if (offs.length === 1) $("e-office").value = offs[0];
      autoReg();
    });
    if (incident) populateForm(incident);
    else clearForm();
  }

  function clearForm() {
    levelTouched = false;
    const d = new Date();
    $("e-datetime").value =
      `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
    ["e-route", "e-km", "e-lat", "e-lng", "e-narr"].forEach((i) => ($(i).value = ""));
    $("e-m").value = 0;
    $("e-deaths").value = 0;
    $("e-injured").value = 0;
    $("e-level").value = LEVELS[0];
    $("e-vehicles").querySelectorAll("input").forEach((c) => (c.checked = false));
    notifyUser(messageId, "");
    $("e-mgmt").value = "";
    delete $("e-mgmt").dataset.touched;
    $("e-project").value = "";
    $("e-infra").value = "";
  }

  function fillCoords() {
    const r = $("e-route").value.trim(),
      km = $("e-km").value;
    if (!r || km === "") {
      warn("Nhập tuyến và Km trước");
      return;
    }
    const p = computeCoords(r, km, $("e-m").value);
    if (!p) {
      warn("Chưa có dữ liệu hình học của tuyến này (nạp file Excel tuyến hoặc nhập tay tọa độ)");
      return;
    }
    $("e-lat").value = p[0].toFixed(6);
    $("e-lng").value = p[1].toFixed(6);
  }

  function readForm() {
    const o = {
      id: editingId || uid(),
      datetime: $("e-datetime").value,
      route: $("e-route").value.trim(),
      routeType: $("e-routeType").value,
      km: parseInt($("e-km").value, 10),
      m: parseInt($("e-m").value, 10) || 0,
      lat: parseFloat($("e-lat").value) || 0,
      lng: parseFloat($("e-lng").value) || 0,
      level: $("e-level").value,
      deaths: parseInt($("e-deaths").value, 10) || 0,
      injured: parseInt($("e-injured").value, 10) || 0,
      vehicles: [...$("e-vehicles").querySelectorAll("input:checked")]
        .map((c) => c.value)
        .join(", "),
      roadCondition: $("e-road").value,
      atgt: $("e-atgt").value,
      cause: $("e-cause").value,
      office: $("e-office").value,
      narrative: $("e-narr").value.trim(),
      mgmt: $("e-mgmt").value,
      project: $("e-project").value.trim(),
      infraCause: $("e-infra").value,
    };
    const rg = regLookup(o.route, o.office, o.km + (o.m || 0) / 1000);
    if (!o.mgmt && rg) o.mgmt = normMg(rg.mgmt);
    if (!o.project && rg) o.project = rg.project || "";
    return o;
  }

  async function saveIncident() {
    if (IS_GUEST) {
      notifyUser(messageId, "Tài khoản Khách chỉ có quyền xem dữ liệu.", "text-red-700");
      return;
    }
    if (IS_EMPLOYEE && editingId) {
      notifyUser(messageId, "Nhân viên không được sửa vụ TNGT đã có.", "text-red-700");
      return;
    }
    let o = readForm();
    if (!o.datetime || !o.route || isNaN(o.km)) {
      notifyUser(
        messageId,
        "Vui lòng nhập đủ: ngày giờ, tuyến đường, lý trình (Km).",
        "text-red-700",
      );
      return;
    }
    if (!o.lat || !o.lng) {
      const p = computeCoords(o.route, o.km, o.m);
      if (p) {
        o.lat = +p[0].toFixed(6);
        o.lng = +p[1].toFixed(6);
      }
    }
    if (!connection.connected) {
      try {
        await loadBackendData();
      } catch (error) {
        console.warn("Tiếp tục lưu ở chế độ cục bộ:", error);
      }
    }
    const isEdit = !!editingId;
    const previous = isEdit ? S.incidents.find((incident) => incident.id === editingId) : null;
    if (isEdit) {
      const ix = S.incidents.findIndex((i) => i.id === editingId);
      if (!previous) {
        warn("Không tìm thấy vụ cần sửa. Vui lòng tải lại trang.");
        return;
      }
      // Preserve the original import, period and fields absent from the entry form.
      o = { ...previous, ...o };
      S.incidents[ix] = o;
    } else {
      o.createdAt = new Date().toISOString();
      S.incidents.push(o);
    }
    invalidateAnalytics();
    try {
      if (IS_EMPLOYEE) {
        await gsPost({ action: "add", data: o });
      } else {
        await saveInc({ action: isEdit ? "update" : "add", data: o });
      }
      if (!IS_EMPLOYEE && !connection.connected && S.settings.gsUrl) {
        await gsPost({
          action: isEdit ? "update" : "add",
          data: o,
        });
      }
    } catch (e) {
      if (isEdit && previous) {
        const ix = S.incidents.indexOf(o);
        if (ix !== -1) S.incidents[ix] = previous;
      } else if (!isEdit) {
        S.incidents = S.incidents.filter((incident) => incident.id !== o.id);
      }
      renderAll();
      notifyUser(messageId, "Lỗi lưu dữ liệu: " + e.message + "", "text-red-700");
      return;
    }
    renderAll();
    toast(isEdit ? "Đã cập nhật vụ TNGT" : "Đã lưu vụ TNGT");
    notifyUser(
      messageId,
      connection.connected ? "Đã lưu vào database." : "Đã lưu cục bộ.",
      "text-green-700",
    );
    if (!isEdit) clearForm();
    return true;
  }

  function populateForm(i) {
    notifyUser(messageId, "");
    levelTouched = true;
    $("e-datetime").value = i.datetime;
    $("e-route").value = i.route;
    $("e-routeType").value = i.routeType || "QL";
    $("e-office").value = i.office;
    $("e-km").value = i.km;
    $("e-m").value = i.m;
    $("e-lat").value = i.lat || "";
    $("e-lng").value = i.lng || "";
    $("e-deaths").value = i.deaths;
    $("e-injured").value = i.injured;
    $("e-level").value = i.level;
    $("e-cause").value = i.cause;
    $("e-road").value = i.roadCondition;
    $("e-atgt").value = i.atgt;
    $("e-narr").value = i.narrative || "";
    $("e-mgmt").value = normMg(i.mgmt);
    $("e-mgmt").dataset.touched = "1";
    $("e-project").value = i.project || "";
    $("e-infra").value = i.infraCause || "";
    const vs = (i.vehicles || "").split(",").map((s) => s.trim());
    $("e-vehicles").querySelectorAll("input").forEach((c) => (c.checked = vs.includes(c.value)));
  }

  return { fieldId, messageId, initForm, clearForm, fillCoords, saveIncident };
}

export const entryForm = createIncidentForm();
const { initForm, clearForm, fillCoords, saveIncident } = entryForm;

async function delIncident(id) {
  if (!confirm("Xóa vụ TNGT này?")) return;
  if (!connection.connected) {
    try {
      await loadBackendData();
    } catch (error) {
      console.warn("Tiếp tục xóa ở chế độ cục bộ:", error);
    }
  }
  const previous = S.incidents;
  S.incidents = S.incidents.filter((i) => i.id !== id);
  try {
    await saveInc({ action: "delete", id });
    if (!connection.connected && S.settings.gsUrl) {
      await gsPost({ action: "delete", id });
    }
  } catch (e) {
    S.incidents = previous;
    renderAll();
    toast("Xóa trên backend lỗi: " + e.message);
    return;
  }
  renderAll();
}

function clearDemo() {
  S.incidents = S.incidents.filter((i) => !i.demo);
  saveInc();
  renderAll();
  toast("Đã xóa dữ liệu mẫu");
}

async function wipeAll() {
  if (!confirm("Xóa TOÀN BỘ vụ TNGT trong database? Thao tác này không thể hoàn tác.")) return;
  try {
    if (!connection.connected) await loadBackendData();
    const count = S.incidents.length;
    await backendWriteQueue.catch(() => {});
    await gsPost({ action: "clearIncidents" });
    S.incidents = [];
    renderAll();
    toast(`Đã xóa ${count} vụ TNGT khỏi database.`);
  } catch (error) {
    toast(`Không thể xóa dữ liệu vụ TNGT: ${error.message}`);
  }
}

export {
  clearDemo,
  clearForm,
  delIncident,
  editIncident,
  fillCoords,
  initForm,
  saveIncident,
  wipeAll,
};
