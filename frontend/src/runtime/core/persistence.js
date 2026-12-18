import { invalidateAnalytics } from "../analytics/filters.js";
import { LS, S, connection, queueBackendWrite } from "./state.js";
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
const saveReg = () => {
  invalidateAnalytics();
  LS.set("tngt_routereg", S.routeReg);
};

export { saveInc, saveReg };
