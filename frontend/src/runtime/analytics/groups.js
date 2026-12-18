import { groupOf, projName, projOf, routeOf } from "../routes/lookup.js";

import { F, filtered, groupStats } from "./filters.js";
import { BD_LABEL, GRP_LABEL } from "../core/constants.js";
import { S } from "../core/state.js";

const mgBadgeCls = (g) => (g === "A" ? "mgA" : g === "B" ? "mgB" : "mgU");
const scopeText = () =>
  F.group === "A"
    ? GRP_LABEL.A
    : F.group === "B"
      ? GRP_LABEL.B + (F.project ? ": " + F.project : "")
      : "Tất cả các nhóm (Nhóm A + Nhóm B)";

function allProjects() {
  const s = new Set();
  S.companies.forEach((c) => c.short && s.add(c.short));
  S.incidents.forEach((i) => {
    if (groupOf(i) === "B") {
      const p = projOf(i);
      if (p) s.add(p);
    }
  });
  return [...s].sort((a, b) => a.localeCompare(b, "vi"));
}

/** Số liệu riêng các đoạn tuyến BOT / DNDA: tổng hợp theo DNDA, điểm hay xảy ra TNGT – tiềm ẩn, danh sách vụ (phục vụ lập văn bản đôn đốc khắc phục) */
function botData(gs) {
  gs = gs || groupStats();
  const base = filtered({ noGroup: true }).filter((i) => groupOf(i) === "B");
  const spots = gs.spots.filter(
    (s) => s.grp === "B" && (!F.project || projName(s.items[0]) === F.project),
  );
  const t30 = Date.now() - 30 * 864e5,
    P = {};
  const get = (o, p) => {
    const k = o + "|" + p;
    return (P[k] = P[k] || {
      office: o,
      project: p,
      range: "",
      routes: new Set(),
      cases: 0,
      deathCases: 0,
      deaths: 0,
      injured: 0,
      black: 0,
      pot: 0,
      last30: 0,
    });
  };
  const rg = (s) => {
    const m = String(s || "").match(/\(([^)]*)\)/);
    return m ? m[1].trim() : "";
  };
  if (!F.route)
    S.companies.forEach((cp) => {
      if (F.office && F.office !== cp.office) return;
      if (F.project && F.project !== cp.short) return;
      const e = get(cp.office, cp.short);
      e.range = rg(cp.name);
    });
  base.forEach((i) => {
    const e = get(i.office || "Chưa xác định", projName(i));
    if (!e.range) e.range = rg(i.company);
    e.routes.add(routeOf(i));
    e.cases++;
    e.deaths += i.deaths;
    e.injured += i.injured;
    if (i.deaths > 0) e.deathCases++;
    if (new Date(i.datetime).getTime() >= t30) e.last30++;
  });
  spots.forEach((s) => {
    const e = get(s.office || "Chưa xác định", projName(s.items[0]));
    if (s.type === BD_LABEL) e.black++;
    else e.pot++;
  });
  const rows = Object.values(P).sort(
    (a, b) =>
      (a.office || "").localeCompare(b.office || "") ||
      b.cases - a.cases ||
      a.project.localeCompare(b.project, "vi"),
  );
  const tot = rows.reduce(
    (t, e) => {
      ["cases", "deathCases", "deaths", "injured", "black", "pot", "last30"].forEach(
        (k) => (t[k] += e[k]),
      );
      return t;
    },
    {
      cases: 0,
      deathCases: 0,
      deaths: 0,
      injured: 0,
      black: 0,
      pot: 0,
      last30: 0,
    },
  );
  const list = base
    .slice()
    .sort(
      (a, b) =>
        (a.office || "").localeCompare(b.office || "") ||
        projName(a).localeCompare(projName(b), "vi") ||
        a.datetime.localeCompare(b.datetime),
    );
  return { rows, spots, list, tot };
}

export { allProjects, botData, mgBadgeCls, scopeText };
