import { createView } from "../core/view.js";
import { F, currentSpots, filtered } from "../analytics/filters.js";
import { S } from "../core/state.js";
import { countsForSpot } from "../analytics/classification.js";
import { BD_LABEL } from "../core/constants.js";
import { $, norm } from "../core/format.js";
import { lastSpots, setLastSpots } from "./blackspots.js";

export const incidentRowsView = createView();

const spotMaps = new WeakMap();

function spotMap(spots = currentSpots()) {
  if (spotMaps.has(spots)) return spotMaps.get(spots);
  const m = {};
  spots.forEach((b, k) => b.items.forEach((v) => (m[v.id] = { spot: b, k })));
  spotMaps.set(spots, m);
  return m;
}
/** Vụ này thuộc điểm nào theo Điều 14: bd = điểm hay xảy ra TNGT, pt = điểm tiềm ẩn, none = chưa thuộc điểm nào, excl = loại theo khoản 3 */
function incClass(i, m, cfg = S.settings.cfg) {
  if (i.kmUnknown) return { code: "unk", label: "Chưa có lý trình – chưa phân loại" };
  if (!countsForSpot(i, cfg))
    return {
      code: "excl",
      label: "Loại khỏi phân loại – không do kết cấu hạ tầng (khoản 3 Điều 14)",
    };
  const from = new Date();
  from.setMonth(from.getMonth() - (cfg.months || 12));
  if (new Date(i.datetime) < from)
    return {
      code: "old",
      label: `Ngoài thời gian quét (quá ${cfg.months || 12} tháng)`,
    };
  const s = m[i.id];
  if (!s)
    return {
      code: "none",
      label: "Chưa thuộc điểm hay xảy ra / tiềm ẩn TNGT",
    };
  return {
    code: s.spot.type === BD_LABEL ? "bd" : "pt",
    label: s.spot.type,
    spot: s.spot,
    k: s.k,
  };
}

function incidentListRows(spots = currentSpots()) {
  const q = norm($("listSearch").value),
    fc = $("listClass").value,
    fk = $("listKind").value,
    sm = spotMap(spots);
  return filtered()
    .slice()
    .sort((a, b) => b.datetime.localeCompare(a.datetime))
    .filter((i) => !q || norm(JSON.stringify(i)).includes(q))
    .map((i) => ({ i, c: incClass(i, sm) }))
    .filter(
      ({ i, c }) =>
        (!fc || c.code === fc) &&
        (!fk ||
          (fk === "death"
            ? i.deaths > 0
            : fk === "inj"
              ? i.deaths === 0 && i.injured > 0
              : i.deaths === 0 && i.injured === 0)),
    );
}
// Page only the display. Classification and exports use the entire filtered list.
const listView = { page: 1, rows: [], filters: "" };

function renderList() {
  const filters = JSON.stringify([
    F,
    $("listSearch").value,
    $("listClass").value,
    $("listKind").value,
  ]);
  const changed = listView.filters !== filters;
  listView.filters = filters;
  renderListPage(changed ? 1 : listView.page, changed, true);
}

function renderListPage(requested, resetScroll = true, refreshRows = false) {
  // Keep the row indices and handling dialog tied to the same scan.
  const spots = currentSpots();
  if (refreshRows || spots !== lastSpots) {
    setLastSpots(spots);
    listView.rows = incidentListRows(spots);
  }
  const rows = listView.rows;
  const size = Number($("listPageSize").value);
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const page = Math.min(pages, Math.max(1, Math.trunc(requested) || 1));
  const start = (page - 1) * size;
  const end = Math.min(start + size, rows.length);
  if (resetScroll || listView.page !== page) $("listScroll").scrollTop = 0;
  listView.page = page;
  incidentRowsView.publish({
    rows: rows.slice(start, end),
    start,
    end,
    total: rows.length,
    page,
    pages,
  });
}
export { incClass, incidentListRows, renderList, renderListPage, spotMap };
