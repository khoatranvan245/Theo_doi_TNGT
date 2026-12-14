import { useEffect, useState } from "react";
import GlobalFilters from "./GlobalFilters.jsx";
import Header from "./Header.jsx";
import Main from "./Main.jsx";
import Overlays from "./Overlays.jsx";

const stylesheetUrls = [
  "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css",
];
const scriptUrls = [
  "https://cdn.tailwindcss.com",
  "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js",
  "https://cdnjs.cloudflare.com/ajax/libs/Chart.js/4.4.1/chart.umd.min.js",
  "https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js",
  "/scripts/runtime.js",
];

function appendStylesheet(href, assets) {
  return new Promise((resolve, reject) => {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = href;
    link.dataset.applicationAsset = "true";
    link.onload = () => resolve(link);
    link.onerror = () => reject(new Error(`Không tải được stylesheet: ${href}`));
    assets.push(link);
    document.head.appendChild(link);
  });
}

function appendScript(src, assets) {
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = src;
    script.dataset.applicationAsset = "true";
    script.onload = () => resolve(script);
    script.onerror = () => reject(new Error(`Không tải được thư viện: ${src}`));
    assets.push(script);
    document.head.appendChild(script);
  });
}

export default function Application() {
  const [auth, setAuth] = useState({ status: "checking", user: null, error: "" });
  const [login, setLogin] = useState({ email: "", password: "" });
  const [loginError, setLoginError] = useState("");
  const [loginBusy, setLoginBusy] = useState(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [logoutError, setLogoutError] = useState("");
  const [sessionCheck, setSessionCheck] = useState(0);

  useEffect(() => {
    let active = true;
    fetch(window.TNGT_API_URL("?action=session"), { credentials: "include" })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok || !result.ok) {
          throw new Error(result.error || `Lỗi API (${response.status})`);
        }
        return result.data;
      })
      .then((user) => {
        if (active) setAuth({ status: "ready", user, error: "" });
      })
      .catch((sessionError) => {
        if (active) {
          setAuth({ status: "error", user: null, error: sessionError.message });
        }
      });

    return () => {
      active = false;
    };
  }, [sessionCheck]);

  useEffect(() => {
    if (!auth.user) return undefined;
    const previousTitle = document.title;
    const previousBodyClass = document.body.className;
    const assets = [];
    let active = true;
    window.TNGT_CURRENT_USER = auth.user;
    document.title = "Phần mềm Theo dõi TNGT – Khu Quản lý đường bộ III";
    document.body.className = "bg-slate-100 text-slate-800";

    const initialize = async () => {
      for (const href of stylesheetUrls) {
        await appendStylesheet(href, assets);
        if (!active) return;
      }
      for (const src of scriptUrls) {
        await appendScript(src, assets);
        if (!active) return;
      }
      if (active) setReady(true);
    };

    initialize().catch((loadError) => {
      if (active) setError(loadError.message);
    });

    return () => {
      active = false;
      assets.forEach((asset) => asset.remove());
      delete window.TNGT_CURRENT_USER;
      document.title = previousTitle;
      document.body.className = previousBodyClass;
    };
  }, [auth.user]);

  async function submitLogin(event) {
    event.preventDefault();
    setLoginBusy(true);
    setLoginError("");
    try {
      const response = await fetch(window.TNGT_API_URL(), {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "login", data: login }),
      });
      const result = await response.json();
      if (!response.ok || !result.ok) {
        throw new Error(result.error || `Lỗi API (${response.status})`);
      }
      setAuth({ status: "ready", user: result.data, error: "" });
      setLogin({ email: "", password: "" });
    } catch (loginRequestError) {
      setLoginError(loginRequestError.message);
    } finally {
      setLoginBusy(false);
    }
  }

  async function logout() {
    setLogoutError("");
    try {
      const response = await fetch(window.TNGT_API_URL(), {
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

  if (auth.status === "checking") {
    return <div className="auth-loading">Đang kiểm tra phiên đăng nhập…</div>;
  }
  if (auth.status === "error") {
    return (
      <main className="auth-page">
        <section className="auth-card" role="alert">
          <h1>Không kết nối được backend</h1>
          <p>{auth.error}</p>
          <button type="button" onClick={() => setSessionCheck((value) => value + 1)}>
            Thử kết nối lại
          </button>
        </section>
      </main>
    );
  }
  if (!auth.user) {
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
          {loginError && <p className="auth-error" role="alert">{loginError}</p>}
          <button type="submit" disabled={loginBusy}>
            {loginBusy ? "Đang đăng nhập…" : "Đăng nhập"}
          </button>
        </form>
      </main>
    );
  }

  return (
    <>
      <Header />
      <div className="auth-toolbar">
        <span>
          <strong id="authUserDisplay">{auth.user.name}</strong> ·{" "}
          {auth.user.role === "ADMIN"
            ? "Quản trị viên"
            : auth.user.role === "EMPLOYEE"
              ? "Nhân viên"
              : "Khách"}
        </span>
        <button type="button" onClick={logout}>Đăng xuất</button>
        {logoutError && <span className="auth-error" role="alert">{logoutError}</span>}
      </div>
      <GlobalFilters />
      <Main />
      <Overlays />
      {!ready && !error && <div className="application-loading">Đang khởi tạo giao diện…</div>}
      {error && (
        <div className="application-error" role="alert">
          Lỗi khởi tạo giao diện: {error}
        </div>
      )}
    </>
  );
}
