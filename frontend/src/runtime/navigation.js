import { activeFilters, populateFilters } from "./filters.js";
import { F, filtered, invalidateAnalytics } from "./analytics/filters.js";
import { matchPath } from "react-router";
import { ensureLibrary } from "./core/libraries.js";
import { hiddenTabs } from "./core/access.js";
import { $ } from "./core/format.js";

const TABS = [
  ["dash", "Tổng quan"],
  ["map", "Bản đồ"],
  ["entry", "Nhập vụ TNGT"],
  ["list", "Danh sách vụ"],
  ["black", "Điểm hay xảy ra TNGT / tiềm ẩn"],
  ["compare", "So sánh cùng kỳ"],
  ["alert", "Cảnh báo"],
  ["routes", "Tuyến đường (Excel)"],
  ["monthly", "Báo cáo tháng"],
  ["report", "Báo cáo"],
  ["settings", "Cài đặt"],
  ["help", "Hướng dẫn"],
];

function visibleTabs(role) {
  const hidden = hiddenTabs(role);
  return TABS.filter(([id]) => !hidden.has(id));
}

function resolveTab(role, path, hash) {
  const requested = path === "/" ? hash.slice(1) : matchPath("/:tab", path)?.params.tab;
  return visibleTabs(role).some(([id]) => id === requested) ? requested : "dash";
}

let active;
let router;
let pending;

function configureNavigation(role, navigate, signal) {
  active = null;
  router = { role, navigate };
  signal.addEventListener(
    "abort",
    () => {
      cancelNavigation();
      router = null;
      active = null;
    },
    { once: true },
  );
}

function cancelNavigation() {
  pending?.resolve(false);
  pending = null;
}

// Editing a row must wait for React to mount the entry form and load its data.
function show(id) {
  if (!router || !visibleTabs(router.role).some(([tab]) => tab === id)) return false;
  cancelNavigation();
  if (active?.id === id && location.pathname === "/" + id) return true;
  return new Promise((resolve) => {
    pending = { id, resolve };
    router.navigate("/" + id);
  });
}

async function preparePage(id, load, bootstrap) {
  if (pending && pending.id !== id) cancelNavigation();
  const scopes = [];
  if (["map", "entry", "routes", "settings"].includes(id)) scopes.push("sheets");
  if (["monthly", "settings"].includes(id)) scopes.push("reports");
  const data = scopes.length
    ? Promise.all([bootstrap, import("./excel/load.js")]).then(([, excel]) =>
        excel.ensureExcelData(...scopes),
      )
    : true;
  const [page, ready, library] = await Promise.all([load(), data, loadTabLibrary(id), bootstrap]);
  if (!ready || (id === "map" && !library))
    throw new Error("Không tải được dữ liệu hoặc thư viện.");
  return page;
}

function loadTabLibrary(id) {
  if (id === "map") return ensureLibrary("map");
  if (id === "dash" || id === "compare") return ensureLibrary("charts");
  return true;
}

function activatePage(id, page) {
  if (active) $("tab-" + active.id).classList.remove("show");
  $("tab-" + id).classList.add("show");
  const filters = $("globalFilters");
  filters.hidden = ["entry", "routes", "monthly", "settings", "help"].includes(id);
  filters.classList.toggle("compact", ["black", "compare", "alert"].includes(id));
  active = { id, page };
  page.render?.();
  if (pending?.id === id) {
    pending.resolve(true);
    pending = null;
  }
}

// Data edits and rollbacks refresh all derived results. Filter changes
// just switch views, so returning to a recent filter can reuse its data.
function renderAll() {
  invalidateAnalytics();
  refreshFilters();
}

function refreshFilters() {
  populateFilters();

  renderFilteredTab();
}

function renderFilteredTab() {
  activeFilters.publish({ filters: { ...F }, count: filtered().length });
  active?.page.render?.();
}

function dashRefresh() {
  if (active?.id === "dash") active.page.refreshCharts();
}

export {
  activatePage,
  cancelNavigation,
  configureNavigation,
  dashRefresh,
  preparePage,
  refreshFilters,
  renderAll,
  renderFilteredTab,
  resolveTab,
  show,
  visibleTabs,
};
