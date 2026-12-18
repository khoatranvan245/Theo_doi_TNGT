import { trackRouteWrite } from "./feedback.js";
import { invalidateRouteIndex } from "../routes/lookup.js";
import { invalidateAnalytics } from "../analytics/filters.js";
import { LS, S, connection, excelStore, queueBackendWrite } from "./state.js";
import { CURRENT_USER, IS_ADMIN, IS_EMPLOYEE } from "./access.js";
import { gsPost } from "./api.js";

const saveInc = (change) => {
  invalidateAnalytics();
  if (connection.importDepth || connection.initializing) return;
  if (CURRENT_USER && !IS_ADMIN) {
    throw new Error(
      IS_EMPLOYEE
        ? "Tài khoản Nhân viên chỉ được thêm vụ TNGT"
        : "Tài khoản Khách chỉ có quyền xem dữ liệu",
    );
  }
  if (connection.connected) {
    if (change) {
      const body = structuredClone(change);
      return queueBackendWrite(() => gsPost(body), "Không lưu được thay đổi vụ TNGT");
    }
    const incidents = S.incidents
      .filter((incident) => !incident.demo)
      .map((incident) => ({ ...incident }));
    return queueBackendWrite(
      () => gsPost({ action: "replaceAll", data: incidents }),
      "Không lưu được vụ TNGT lên backend",
    );
  }
  if (CURRENT_USER) {
    throw new Error("Không thể lưu khi chưa kết nối backend");
  }
  LS.set("tngt_incidents", S.incidents);
};

export function patchIncident(patches, incident, values) {
  for (const [field, value] of Object.entries(values)) {
    if (incident[field] === value) continue;
    if (!incident.demo) {
      if (!patches.has(incident.id)) patches.set(incident.id, { changes: {}, previous: {} });
      const { changes, previous } = patches.get(incident.id);
      if (!(field in previous)) previous[field] = incident[field] ?? (typeof value === "string" ? "" : 0);
      changes[field] = value;
    }
    incident[field] = value;
  }
}

export function saveRouteEdit(patches) {
  invalidateRouteIndex();
  invalidateAnalytics();
  if (connection.importDepth || connection.initializing) return;
  if (!connection.connected) {
    saveReg();
    if (patches.size) saveInc();
    return;
  }
  if (CURRENT_USER && !IS_ADMIN) throw new Error("Không có quyền sửa tuyến");
  const incidents = Array.from(patches, ([id, patch]) => ({ id, ...patch }));
  return queueBackendWrite(
    trackRouteWrite(excelStore.prepareRouteSave(incidents)),
    "Không lưu được thay đổi tuyến. Hãy tải lại trang",
  );
}

const saveReg = () => {
  invalidateRouteIndex();
  invalidateAnalytics();
  LS.set("tngt_routereg", S.routeReg);
};

export { saveInc, saveReg };
