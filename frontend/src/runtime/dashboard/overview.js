import { createView } from "../core/view.js";
import { dashList } from "./charts.js";
import { currentAlerts, currentSpots } from "../analytics/filters.js";
import { BD_LABEL } from "../core/constants.js";
import { dxChips } from "./controls.js";
import { renderRouteDash } from "./routeSummary.js";
import { renderPanorama } from "./panorama.js";

export const indicatorsView = createView();
export const recentIncidentsView = createView();
export const recentAlertsView = createView();

function renderDash() {
  const list = dashList();
  const spots = currentSpots();
  const bd = spots.filter((b) => b.type === BD_LABEL).length,
    nC = list.length,
    nD = list.reduce((s, i) => s + i.deaths, 0),
    nI = list.reduce((s, i) => s + i.injured, 0),
    nDC = list.filter((i) => i.deaths > 0).length,
    xf = dxChips().length;
  const k = [
    [
      "Tổng số vụ TNGT",
      nC,
      "#1e3a8a",
      xf ? "đang lọc chéo từ biểu đồ" : "theo bộ lọc chung",
      "cases",
    ],
    ["Số người chết", nD, "#b91c1c", nDC + " vụ có người chết", "deaths"],
    [
      "Số người bị thương",
      nI,
      "#ea580c",
      nC ? (nI / nC).toFixed(2) + " người / vụ" : "",
      "injured",
    ],
    [
      "Tỷ lệ vụ có người chết",
      nC ? ((nDC / nC) * 100).toFixed(1) + "%" : "0%",
      "#9d174d",
      nDC + " / " + nC + " vụ",
      "",
    ],
    [
      "Chết / 100 vụ",
      nC ? ((nD / nC) * 100).toFixed(1) : "0",
      "#7c3aed",
      "mức độ nghiêm trọng",
      "",
    ],
    ["Số điểm hay xảy ra TNGT", bd, "#7f1d1d", "xét 12 tháng gần nhất", ""],
  ];
  indicatorsView.publish({ k });
  const latest = list
    .slice()
    .sort((a, b) => b.datetime.localeCompare(a.datetime))
    .slice(0, 10);
  recentIncidentsView.publish({ latest });
  renderRouteDash(list);
  renderPanorama(list);
  const al = currentAlerts().slice(0, 4);
  recentAlertsView.publish({ al });
}

export { renderDash };
