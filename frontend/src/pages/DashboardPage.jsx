import { routeChangeView, closeRd } from "../runtime/routes/summaryActions.js";
import { DetailDialog } from "../components/dialogs/DetailDialog.jsx";
import { RouteChangeForm } from "../components/routes/RouteChangeForm.jsx";
import { RouteFixBanner } from "../components/routes/RouteFixForm.jsx";
import { GroupPanel } from "../components/dashboard/GroupPanel.jsx";
import { GroupBar } from "../components/dashboard/GroupBar.jsx";
import { RecentAlerts, RecentIncidents, Indicators } from "../components/dashboard/Overview.jsx";
import { YearComparison } from "../components/dashboard/YearComparison.jsx";
import { Panorama } from "../components/dashboard/Panorama.jsx";
import { RouteSummary } from "../components/dashboard/RouteSummary.jsx";
import { ChartPanel, ChartControls } from "../components/dashboard/ChartPanel.jsx";
import { groupStats } from "../runtime/analytics/filters.js";
import { renderDash } from "../runtime/dashboard/overview.js";
import { renderDashX } from "../runtime/dashboard/extended.js";
import { renderGroupBar, renderGroupPanel } from "../runtime/groupPanel.js";
import { renderRouteFixBanner } from "../runtime/routes/fixes.js";
import { renderYoY } from "../runtime/dashboard/yearComparison.js";

export default function DashboardPage() {
  return (
    <section id="tab-dash" className="tab">
      <div id="grpBarDash" className="card mb-3" style={{ borderLeft: "6px solid #1e3a8a" }}>
        <GroupBar page="dash" />
      </div>
      <div id="dashCtl" className="card mb-3" style={{ borderLeft: "6px solid #0f766e" }}>
        <ChartControls />
      </div>
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3" id="kpis">
        <Indicators />
      </div>
      <div id="dashX" className="mt-3 space-y-3">
        <ChartPanel />
      </div>
      <div id="dashGroups" className="space-y-3 mt-3">
        <GroupPanel />
      </div>
      <div id="dashYoY" className="mt-3">
        <YearComparison />
      </div>
      <div id="dashPanorama" className="mt-3">
        <Panorama />
      </div>
      <RouteFixBanner />
      <div id="dashRoutes" className="space-y-3 mt-3">
        <RouteSummary />
      </div>
      <div className="grid md:grid-cols-3 gap-3 mt-3">
        <div className="card md:col-span-2">
          <h2 className="font-bold mb-2">Bảng thống kê TNGT mới nhất</h2>
          <div className="scroll">
            <table className="t" id="dashTable">
              <RecentIncidents />
            </table>
          </div>
        </div>
        <div className="card">
          <h2 className="font-bold mb-1">Cảnh báo tăng đột biến (30 ngày)</h2>
          <div id="dashAlerts" className="text-sm space-y-1">
            <RecentAlerts />
          </div>
        </div>
      </div>

      <DetailDialog
        view={routeChangeView}
        id="rdModal"
        bodyId="rdBody"
        maxWidth={640}
        onDismiss={closeRd}
      >
        <RouteChangeForm />
      </DetailDialog>
    </section>
  );
}

export function refreshCharts() {
  renderDash();
  renderDashX();
}

export function render() {
  const stats = groupStats();
  renderGroupBar("dash", stats);
  refreshCharts();
  renderRouteFixBanner();
  renderGroupPanel(stats);
  renderYoY();
}
