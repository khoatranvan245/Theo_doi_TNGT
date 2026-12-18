import { createView } from "../core/view.js";
import { DIMS, DXC, DXS, METRIC_LABEL, dashList, dxMv } from "./charts.js";
import { norm, toast } from "../core/format.js";
import { mgText } from "../routes/lookup.js";
import { dxChips } from "./controls.js";
import { ensureLibrary } from "../core/libraries.js";
import { incRows } from "../incidents/export.js";

export const drillTableView = createView();

function dxSort(list) {
  const a = list.slice(),
    s = DXS.sort;
  if (s === "deaths")
    a.sort(
      (x, y) =>
        y.deaths - x.deaths || y.injured - x.injured || y.datetime.localeCompare(x.datetime),
    );
  else if (s === "injured")
    a.sort((x, y) => y.injured - x.injured || y.datetime.localeCompare(x.datetime));
  else if (s === "route") a.sort((x, y) => x.route.localeCompare(y.route, "vi") || x.km - y.km);
  else a.sort((x, y) => y.datetime.localeCompare(x.datetime));
  return a;
}

function renderDrill(list) {
  const q = norm(DXS.q),
    l = q
      ? list.filter((i) =>
          norm(
            [i.route, i.office, i.cause, i.vehicles, i.narrative, i.level, mgText(i)].join(" "),
          ).includes(q),
        )
      : list,
    rows = dxSort(l);
  DXC.drill = rows;
  const dsum = rows.reduce((s, i) => s + i.deaths, 0),
    isum = rows.reduce((s, i) => s + i.injured, 0),
    shown = rows.slice(0, DXS.limit);
  const chips = dxChips();
  drillTableView.publish({ rows, dsum, isum, shown, chips });
}

function filterDrill(query) {
  DXS.q = query;
  DXS.limit = 15;
  renderDrillOnly();
}

function sortDrill(sort) {
  DXS.sort = sort;
  renderDrillOnly();
}

function showMoreDrill() {
  DXS.limit += 15;
  renderDrillOnly();
}

function renderDrillOnly() {
  renderDrill(dashList());
}

async function exportDrill() {
  if (!(await ensureLibrary("excel"))) return;
  const rows = DXC.drill;
  if (!rows.length) {
    toast("Không có dữ liệu để xuất");
    return;
  }
  const wb = XLSX.utils.book_new(),
    st = (r, dim) => {
      const tot = r.reduce((s, x) => s + dxMv(x), 0);
      return r.map((x) => ({
        [DIMS[dim].label.split(" (")[0]]: x.label,
        "Số vụ": x.cases,
        "Vụ có người chết": x.deathCases,
        "Số người chết": x.deaths,
        "Số người bị thương": x.injured,
        ["% " + METRIC_LABEL[DXS.metric]]: tot ? +((dxMv(x) / tot) * 100).toFixed(1) : 0,
      }));
    };
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(incRows(rows)), "Chi tiết đang xem");
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(st(DXC.barRows, DXS.barDim)),
    "Cơ cấu - cột",
  );
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(st(DXC.pieRows, DXS.pieDim)),
    "Cơ cấu - tròn",
  );
  XLSX.writeFile(wb, "dashboard_chi_tiet_TNGT.xlsx");
  toast(`Đã xuất ${rows.length} vụ`);
}

export { exportDrill, filterDrill, renderDrill, showMoreDrill, sortDrill };
