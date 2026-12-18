import { useState } from "react";
import { apiUrl } from "../services/apiUrl.js";
export default function UserToolbar({ user }) {
  const [logoutError, setLogoutError] = useState("");
  async function logout() {
    setLogoutError("");
    try {
      const response = await fetch(apiUrl(), {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "logout" }),
      });
      const result = await response.json();
      if (!response.ok || !result.ok) {
        throw new Error(result.error || `Lỗi API (${response.status})`);
      }
      window.location.reload();
    } catch (logoutRequestError) {
      setLogoutError(logoutRequestError.message);
    }
  }

  return (
    <div className="auth-toolbar">
      <span>
        <strong id="authUserDisplay">{user.name}</strong> ·{" "}
        {user.role === "ADMIN" ? "Quản trị viên" : user.role === "EMPLOYEE" ? "Nhân viên" : "Khách"}
      </span>
      <button type="button" onClick={logout}>
        Đăng xuất
      </button>
      {logoutError && (
        <span className="auth-error" role="alert">
          {logoutError}
        </span>
      )}
    </div>
  );
}
