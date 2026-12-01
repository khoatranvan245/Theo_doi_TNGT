import AlertsPage from "./AlertsPage.jsx";
import BlackspotsPage from "./BlackspotsPage.jsx";
import DashboardPage from "./DashboardPage.jsx";
import GuidePage from "./GuidePage.jsx";
import IncidentEntryPage from "./IncidentEntryPage.jsx";
import IncidentListPage from "./IncidentListPage.jsx";
import MapPage from "./MapPage.jsx";
import MonthlyReportPage from "./MonthlyReportPage.jsx";
import PeriodComparisonPage from "./PeriodComparisonPage.jsx";
import ReportsPage from "./ReportsPage.jsx";
import RouteDataPage from "./RouteDataPage.jsx";
import SettingsPage from "./SettingsPage.jsx";

const pageComponents = {
  "tab-dash": DashboardPage,
  "tab-map": MapPage,
  "tab-entry": IncidentEntryPage,
  "tab-list": IncidentListPage,
  "tab-black": BlackspotsPage,
  "tab-compare": PeriodComparisonPage,
  "tab-alert": AlertsPage,
  "tab-routes": RouteDataPage,
  "tab-monthly": MonthlyReportPage,
  "tab-report": ReportsPage,
  "tab-settings": SettingsPage,
  "tab-guide": GuidePage,
};

export default function TabPages() {
  return Object.entries(pageComponents).map(([id, Page]) => <Page key={id} />);
}
