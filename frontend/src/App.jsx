import { lazy, Suspense, useEffect, useState } from "react";
import { apiUrl } from "./services/apiUrl.js";
import LoginPage from "./pages/LoginPage.jsx";
import LoadingStatus from "./components/LoadingStatus.jsx";

const AppLayout = lazy(() =>
  import("./layouts/AppLayout.jsx").catch((error) => {
    console.error(error);
    return {
      default: function LoadError() {
        return (
          <div className="application-error" role="alert">
            Không tải được ứng dụng.{" "}
            <button type="button" onClick={() => window.location.reload()}>
              Tải lại
            </button>
          </div>
        );
      },
    };
  }),
);

export default function App() {
  const [auth, setAuth] = useState({ status: "checking", user: null, error: "" });

  const [sessionCheck, setSessionCheck] = useState(0);

  useEffect(() => {
    let active = true;
    fetch(apiUrl("?action=session"), { credentials: "include" })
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

  if (auth.status === "checking") {
    return <LoadingStatus>Đang kiểm tra phiên đăng nhập…</LoadingStatus>;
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
  if (!auth.user)
    return <LoginPage onLogin={(user) => setAuth({ status: "ready", user, error: "" })} />;

  return (
    <Suspense fallback={<LoadingStatus>Đang tải ứng dụng…</LoadingStatus>}>
      <AppLayout user={auth.user} />
    </Suspense>
  );
}
