import { DXC, DXF, DXS, dashList, dxRows, ymdS } from "./charts.js";
import { dashRefresh, refreshFilters } from "../navigation.js";
import { toast } from "../core/format.js";
import { F, filtered } from "../analytics/filters.js";

/* ---- thao tác lọc chéo ---- */
function setChartOption(key, value) {
  if (!["gran", "barDim", "pieDim", "compare"].includes(key)) return;
  DXS[key] = value;

  if (key === "gran") DXF.bucket = null;
  dashRefresh();
}

function toggleChartRow(dim, chart, index) {
  const rows = chart === "bar" ? DXC.barRows : DXC.pieRows;
  if (rows[index]) toggleDim(dim, rows[index]);
}

function toggleDim(dim, r) {
  const vals = r.other ? [...r.otherSet] : [r.label],
    s = DXF.dims[dim] || (DXF.dims[dim] = new Set()),
    all = vals.every((v) => s.has(v));
  vals.forEach((v) => (all ? s.delete(v) : s.add(v)));
  if (!s.size) delete DXF.dims[dim];
  dxAfterFilter();
}

function toggleBucket(key, g) {
  if (!DXF.bucket || DXF.bucket.gran !== g) DXF.bucket = { gran: g, keys: new Set() };
  if (DXF.bucket.keys.has(key)) DXF.bucket.keys.delete(key);
  else DXF.bucket.keys.add(key);
  if (!DXF.bucket.keys.size) DXF.bucket = null;
  dxAfterFilter();
}

function dxAfterFilter() {
  DXS.limit = 15;
  setTimeout(() => {
    dashRefresh();
    const n = dashList().length;
    toast(
      dxChips().length
        ? `Đang lọc chéo ${DXC.chips.length} điều kiện – còn ${n} vụ (xem chi tiết ở bảng bên dưới)`
        : `Đã bỏ lọc chéo – ${n} vụ`,
    );
  }, 0);
}

function dxChips() {
  const a = [];
  Object.keys(DXF.dims).forEach((k) => DXF.dims[k].forEach((v) => a.push({ k, v })));
  if (DXF.bucket) DXF.bucket.keys.forEach((v) => a.push({ k: "bucket", v, g: DXF.bucket.gran }));
  DXC.chips = a;
  return a;
}

function removeChip(i) {
  const c = DXC.chips[i];
  if (!c) return;
  if (c.k === "bucket") {
    DXF.bucket.keys.delete(c.v);
    if (!DXF.bucket.keys.size) DXF.bucket = null;
  } else {
    DXF.dims[c.k].delete(c.v);
    if (!DXF.dims[c.k].size) delete DXF.dims[c.k];
  }
  DXS.limit = 15;
  dashRefresh();
}

function clearDF() {
  DXF.dims = {};
  DXF.bucket = null;
  DXS.limit = 15;
  dashRefresh();
}

function setMetric(m) {
  DXS.metric = m;
  dashRefresh();
}

function setQuick(p) {
  const now = new Date(),
    y = now.getFullYear(),
    mo = now.getMonth(),
    r = dxQuickRange(p);
  F.period = "";
  DXF.bucket = null;
  if (p === "year") {
    F.year = String(y);
    F.from = "";
    F.to = "";
  } else if (p === "all") {
    F.year = "";
    F.from = "";
    F.to = "";
  } else if (r) {
    F.year = "";
    F.from = r.from;
    F.to = r.to;
  } else return;
  refreshFilters();
}

function dxQuickRange(p) {
  const now = new Date(),
    y = now.getFullYear(),
    mo = now.getMonth(),
    back = (n) => {
      const d = new Date(now);
      d.setDate(d.getDate() - n);
      return ymdS(d);
    };
  switch (p) {
    case "month":
      return { from: ymdS(new Date(y, mo, 1)), to: ymdS(now) };
    case "lastmonth":
      return {
        from: ymdS(new Date(y, mo - 1, 1)),
        to: ymdS(new Date(y, mo, 0)),
      };
    case "quarter":
      return {
        from: ymdS(new Date(y, Math.floor(mo / 3) * 3, 1)),
        to: ymdS(now),
      };
    case "d30":
      return { from: back(29), to: ymdS(now) };
    case "d90":
      return { from: back(89), to: ymdS(now) };
    case "m12": {
      const d = new Date(y - 1, mo, now.getDate() + 1);
      return { from: ymdS(d), to: ymdS(now) };
    }
    default:
      return null;
  }
}

function dxCurQuick() {
  const now = new Date();
  if (F.period) return "custom";
  if (!F.from && !F.to)
    return F.year === String(now.getFullYear()) ? "year" : F.year === "" ? "all" : "custom";
  for (const p of ["month", "lastmonth", "quarter", "d30", "d90", "m12"]) {
    const r = dxQuickRange(p);
    if (!F.year && r.from === F.from && r.to === F.to) return p;
  }
  return "custom";
}

function addCat(dim, v) {
  if (!v) return;
  const s = DXF.dims[dim] || (DXF.dims[dim] = new Set());
  s.add(v);
  dxAfterFilter();
}

function dxFillCat(dim) {
  const rows = dxRows(filtered(), dim, 0)
    .sort((a, b) => b.cases - a.cases)
    .slice(0, 80);
  return rows;
}

export {
  addCat,
  clearDF,
  dxChips,
  dxCurQuick,
  dxFillCat,
  removeChip,
  setChartOption,
  setMetric,
  setQuick,
  toggleBucket,
  toggleChartRow,
  toggleDim,
};
