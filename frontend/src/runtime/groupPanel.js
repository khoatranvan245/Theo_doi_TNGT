import { createView } from "./core/view.js";
import { F, filtered } from "./analytics/filters.js";
import { $ } from "./core/format.js";
import { refreshFilters, renderFilteredTab } from "./navigation.js";
import { groupOf } from "./routes/lookup.js";
import { filterOptions } from "./filters.js";
import { botData, scopeText } from "./analytics/groups.js";

export const groupBars = { dash: createView(), black: createView(), report: createView() },
  groupPanelView = createView();

function setGroup(g) {
  F.group = g || "";
  if (F.group !== "B") F.project = "";
  renderFilteredTab();
}

function setProject(p) {
  F.project = p || "";
  if (F.project) F.group = "B";
  renderFilteredTab();
}

/** Tab phụ: Tất cả | Nhóm A | Nhóm B (+ chọn DNDA) – dùng chung cho Tổng quan, Điểm hay xảy ra TNGT và Báo cáo */
function renderGroupBar(id, stats) {
  // Only the dashboard needs full statistics including black spots.
  const counts = { A: 0, B: 0, U: 0 };
  if (!stats) {
    for (const incident of filtered({ noGroup: true, noProject: true })) {
      counts[groupOf(incident)]++;
    }
  }
  const n = (g) => (stats ? stats.G[g].cases : counts[g]),
    tot = n("A") + n("B") + n("U");
  groupBars[id].publish({
    filters: { ...F },
    scope: scopeText(),
    projects: filterOptions.getSnapshot().projects,
    counts: { A: n("A"), B: n("B"), U: n("U") },
    tot,
  });
}
/** Dashboard: so sánh Nhóm A – Nhóm B, theo Văn phòng, và bảng theo từng DNDA */
function renderGroupPanel(GS) {
  if (!GS) return;
  const G = GS.G,
    B = botData(GS);
  groupPanelView.publish({ G, B, GS });
}
function resetFilters() {
  Object.assign(F, { route: "", office: "", group: "", project: "" });
  if (!$("globalFilters").classList.contains("compact")) {
    Object.assign(F, {
      from: "",
      to: "",
      period: "",
      year: String(new Date().getFullYear()),
    });
  }
  refreshFilters();
}

export { renderGroupBar, renderGroupPanel, resetFilters, setGroup, setProject };
