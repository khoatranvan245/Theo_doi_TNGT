import { S } from "../core/state.js";
import { classifyBlackSpots } from "./classification.js";
import { spikeAlerts } from "./alerts.js";
import { groupOf, projOf, routeOf } from "../routes/lookup.js";
import { fmtD } from "../core/format.js";
import { BD_LABEL } from "../core/constants.js";
import { createAnalyticsCache } from "./analyticsCache.js";

/* ============ BỘ LỌC ============ */
const F = {
  route: "",
  office: "",
  from: "",
  to: "",
  period: "",
  group: "",
  project: "",
  year: String(new Date().getFullYear()),
};
const { filtered, currentSpots, currentAlerts, groupStats, invalidateAnalytics } =
  createAnalyticsCache(S, F, {
    select: selectIncidents,
    classify: classifyBlackSpots,
    alerts: spikeAlerts,
    groups: calculateGroupStats,
  });

function selectIncidents(opts) {
  return S.incidents.filter((i) => {
    if (F.period && !opts.noDate && (i.period || "") !== F.period)
      return false;
    if (F.route && i.route !== F.route && routeOf(i) !== F.route)
      return false;
    if (F.office && i.office !== F.office) return false;
    if (!opts.noGroup && F.group && groupOf(i) !== F.group) return false;
    if (!opts.noProject && F.project && projOf(i) !== F.project)
      return false;
    if (!opts.noDate) {
      const d = i.datetime.slice(0, 10);
      if (F.from && d < F.from) return false;
      if (F.to && d > F.to) return false;
      if (
        F.year &&
        !F.period &&
        !F.from &&
        !F.to &&
        d.slice(0, 4) !== F.year
      )
        return false;
    } // chỉ hiển thị năm đang chọn (mặc định năm hiện tại); năm trước chỉ dùng để so sánh
    return true;
  });
}

function periodText() {
  if (F.from || F.to)
    return `từ ${F.from ? fmtD(new Date(F.from)) : "…"} đến ${F.to ? fmtD(new Date(F.to)) : "…"}`;
  if (F.period) return "theo kỳ báo cáo đã chọn";
  if (F.year) return "năm " + F.year;
  return "toàn bộ dữ liệu hiện có";
}
/** Số liệu từng nhóm (không phụ thuộc bộ lọc nhóm / DNDA để luôn so sánh được Nhóm A với Nhóm B) */
function calculateGroupStats(base, spots, t30) {
  const z = () => ({
      cases: 0,
      deathCases: 0,
      deaths: 0,
      injured: 0,
      black: 0,
      pot: 0,
      last30: 0,
    }),
    G = { A: z(), B: z(), U: z() },
    OFF = {};
  const off = (o, g) => {
    const e = (OFF[o] = OFF[o] || { A: z(), B: z(), U: z() });
    return e[g];
  };
  base.forEach((i) => {
    const g = groupOf(i),
      t = new Date(i.datetime).getTime();
    [G[g], off(i.office || "Chưa xác định", g)].forEach((s) => {
      s.cases++;
      s.deaths += i.deaths;
      s.injured += i.injured;
      if (i.deaths > 0) s.deathCases++;
      if (t >= t30) s.last30++;
    });
  });
  spots.forEach((s) => {
    [G[s.grp], off(s.office || "Chưa xác định", s.grp)].forEach((x) => {
      if (s.type === BD_LABEL) x.black++;
      else x.pot++;
    });
  });
  return { G, OFF, spots };
}

export { F, currentAlerts, currentSpots, filtered, groupStats, invalidateAnalytics, periodText };
