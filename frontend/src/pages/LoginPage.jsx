import { useState } from "react";
import { apiUrl } from "../services/apiUrl.js";
export default function LoginPage({ onLogin }) {
  const [login, setLogin] = useState({ email: "", password: "" });
  const [loginError, setLoginError] = useState("");
  const [loginBusy, setLoginBusy] = useState(false);

  async function submitLogin(event) {
    event.preventDefault();
    setLoginBusy(true);
    setLoginError("");
    try {
      const response = await fetch(apiUrl(), {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "login", data: login }),
      });
      const result = await response.json();
      if (!response.ok || !result.ok) {
        throw new Error(result.error || `Lỗi API (${response.status})`);
      }
      onLogin(result.data);
    } catch (loginRequestError) {
      setLoginError(loginRequestError.message);
    } finally {
      setLoginBusy(false);
    }
  }

  return (
    <main className="auth-page">
      <form className="auth-card" onSubmit={submitLogin}>
        <h1>Đăng nhập</h1>
        <p>Phần mềm Theo dõi Tai nạn giao thông</p>
        <label>
          Email
          <input
            type="email"
            name="email"
            autoComplete="username"
            required
            value={login.email}
            onChange={(event) => setLogin({ ...login, email: event.target.value })}
          />
        </label>
        <label>
          Mật khẩu
          <input
            type="password"
            name="password"
            autoComplete="current-password"
            required
            value={login.password}
            onChange={(event) => setLogin({ ...login, password: event.target.value })}
          />
        </label>
        {loginError && (
          <p className="auth-error" role="alert">
            {loginError}
          </p>
        )}
        <button type="submit" disabled={loginBusy}>
          {loginBusy ? "Đang đăng nhập…" : "Đăng nhập"}
        </button>
      </form>
    </main>
  );
}
