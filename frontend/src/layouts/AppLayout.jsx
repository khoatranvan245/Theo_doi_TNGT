import { useLayoutEffect, useRef } from "react";
import { BrowserRouter, Navigate, useLocation, useNavigate } from "react-router";
import { startRuntime } from "../runtime/index.js";
import { resolveTab } from "../runtime/navigation.js";
import GlobalFilters from "../components/GlobalFilters.jsx";
import Header from "../components/Header.jsx";
import AppDialogs from "../components/dialogs/AppDialogs.jsx";
import UserToolbar from "../components/UserToolbar.jsx";
import PageRouter from "../routes/PageRouter.jsx";

function Workspace({ user }) {
  const location = useLocation();
  const navigate = useNavigate();
  const tab = resolveTab(user.role, location.pathname, location.hash);
  const session = useRef(null);

  useLayoutEffect(() => {
    const previousTitle = document.title;
    const previousClass = document.body.className;
    const controller = new AbortController();
    const { signal } = controller;
    document.title = "Phần mềm Theo dõi TNGT – Khu Quản lý đường bộ III";
    document.body.className = "bg-slate-100 text-slate-800";
    // Runtime navigation always uses absolute paths. Changing tabs keeps the same session.
    const bootstrap = startRuntime(user, signal, navigate);
    session.current = { bootstrap, signal };
    return () => {
      controller.abort();
      document.title = previousTitle;
      document.body.className = previousClass;
    };
  }, [user]);

  return (
    <>
      <Header role={user.role} />
      <UserToolbar user={user} />
      <GlobalFilters role={user.role} />
      <main className="max-w-7xl mx-auto px-3 py-3 space-y-3">
        {location.pathname !== "/" + tab && (
          <Navigate replace to={{ pathname: "/" + tab, search: location.search }} />
        )}
        <PageRouter tab={tab} role={user.role} session={session} />
      </main>
      <AppDialogs role={user.role} />
    </>
  );
}

export default function AppLayout({ user }) {
  return (
    <BrowserRouter>
      <Workspace user={user} />
    </BrowserRouter>
  );
}
