import { memo, useEffect, useLayoutEffect, useRef, useState } from "react";
import { activatePage, cancelNavigation, preparePage } from "../runtime/navigation.js";
import LoadingStatus from "../components/LoadingStatus.jsx";

export const loaders = {
  "tab-dash": () => import("../pages/DashboardPage.jsx"),
  "tab-map": () => import("../pages/MapPage.jsx"),
  "tab-entry": () => import("../pages/IncidentEntryPage.jsx"),
  "tab-list": () => import("../pages/IncidentListPage.jsx"),
  "tab-black": () => import("../pages/BlackspotsPage.jsx"),
  "tab-compare": () => import("../pages/PeriodComparisonPage.jsx"),
  "tab-alert": () => import("../pages/AlertsPage.jsx"),
  "tab-routes": () => import("../pages/RouteDataPage.jsx"),
  "tab-monthly": () => import("../pages/MonthlyReportPage.jsx"),
  "tab-report": () => import("../pages/ReportsPage.jsx"),
  "tab-settings": () => import("../pages/SettingsPage.jsx"),
  "tab-help": () => import("../pages/HelpPage.jsx"),
};

// Keep visited DOM intact so background tabs retain drafts, pagination and the Leaflet map.
const MountedPage = memo(function MountedPage({ page, role }) {
  const Page = page.default;
  return <Page role={role} />;
});

export default function PageRouter({ tab, role, session }) {
  const [pages, setPages] = useState({});
  const [error, setError] = useState("");
  const [readyTab, setReadyTab] = useState(null);
  const initialized = useRef(new Set());

  useEffect(() => {
    let current = true;
    const { bootstrap, signal } = session.current;
    setReadyTab(null);
    setError("");
    preparePage(tab, loaders["tab-" + tab], bootstrap)
      .then((page) => {
        if (!current || signal.aborted) return;
        setPages((previous) => (previous[tab] ? previous : { ...previous, [tab]: page }));
        setReadyTab(tab);
      })
      .catch((error) => {
        if (!current || signal.aborted) return;
        cancelNavigation();
        setError(error.message);
      });
    return () => {
      current = false;
    };
  }, [tab, session]);

  useLayoutEffect(() => {
    const page = pages[tab];
    if (!page || readyTab !== tab || error) return;
    try {
      if (!initialized.current.has(tab)) {
        const { signal } = session.current;

        page.init?.(signal);
        initialized.current.add(tab);
      }
      activatePage(tab, page);
    } catch (error) {
      cancelNavigation();
      setError(error.message);
    }
  }, [pages, tab, session, readyTab, error]);

  return (
    <>
      {Object.entries(pages).map(([id, page]) => (
        <MountedPage key={id} page={page} role={role} />
      ))}
      {readyTab !== tab && !error && <LoadingStatus delayed={Object.keys(pages).length > 0} />}
      {error && (
        <div className="application-error" role="alert">
          Không mở được trang. {error}{" "}
          <button type="button" onClick={() => window.location.reload()}>
            Tải lại
          </button>
        </div>
      )}
    </>
  );
}
