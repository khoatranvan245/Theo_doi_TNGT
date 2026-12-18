import { IS_ADMIN, IS_EMPLOYEE, IS_GUEST } from "./access.js";
import { apiUrl } from "../../services/apiUrl.js";

async function gsPost(body) {
  const employeeCanWrite =
    IS_EMPLOYEE && ["add", "bulk"].includes(body?.action);
  if (!IS_ADMIN && !employeeCanWrite) {
    throw new Error(
      IS_GUEST
        ? "Tài khoản Khách chỉ có quyền xem dữ liệu"
        : "Tài khoản Nhân viên chỉ được thêm vụ TNGT",
    );
  }
  const r = await fetch(apiUrl(), {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const j = await r.json();
  if (!r.ok || !j.ok) {
    const error = new Error(j.error || `Lỗi API (${r.status})`);
    error.status = r.status;
    throw error;
  }
  return j;
}

async function gsGet(action, scope) {
  const r = await fetch(
    apiUrl("?action=" + encodeURIComponent(action) +
      (scope ? "&scope=" + encodeURIComponent(scope) : "")),
    { credentials: "include" },
  );
  const j = await r.json();
  // Compatibility with backends deployed before the combined read.
  if (action === "bootstrap" && r.status === 400 && j.error === "Action không hợp lệ") {
    const [incidents, shared, overview] = await Promise.all([
      gsGet("incidents"), gsGet("sharedState"), gsGet("excelData", "overview"),
    ]);
    return { incidents, shared, overview };
  }
  if (!r.ok || !j.ok) throw new Error(j.error || `Lỗi API (${r.status})`);
  return j.data;
}

export { gsGet, gsPost };
