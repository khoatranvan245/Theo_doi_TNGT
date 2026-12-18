import { createView } from "../core/view.js";
import { BD_LABEL, LEVELS, MG_B, MG_D, MG_U, OFFICES, normMg } from "../core/constants.js";
import { F, currentSpots } from "../analytics/filters.js";
import { S } from "../core/state.js";
import { kmVal } from "../core/format.js";
import { mgOf, projOf, regLookup } from "../routes/lookup.js";
import { refreshFilters } from "../navigation.js";

export const routeSummaryView = createView();

/* ---- Dashboard theo tuyến / Văn phòng / hình thức quản lý ---- */
const MG_COLOR = {
  [MG_D]: "#1e3a8a",
  [MG_B]: "#c2410c",
  [MG_U]: "#64748b",
};

function routeDetail(list) {
  const z = () => ({
    len: 0,
    segs: 0,
    cases: 0,
    deaths: 0,
    injured: 0,
    lv: [0, 0, 0, 0],
    black: 0,
    pot: 0,
    last30: 0,
  });
  const rows = {},
    t30 = Date.now() - 30 * 864e5;
  const get = (o, route, road) => {
    const k = o + "|" + route;
    const e = (rows[k] = rows[k] || {
      office: o,
      route,
      road: road || route,
      D: z(),
      B: z(),
      U: z(),
      projects: new Set(),
    });
    if (road && e.road === route) e.road = road;
    return e;
  };
  const grp = (mg) => (mg === MG_B ? "B" : mg === MG_D ? "D" : "U");
  S.routeReg.forEach((r) => {
    const o = r.office || "Chưa xác định";
    if (F.office && F.office !== o) return;
    if (F.route && F.route !== r.route && F.route !== r.road) return;
    const e = get(o, r.route, r.road),
      g = e[grp(normMg(r.mgmt) || MG_D)];
    g.segs++;
    if (r.main !== false) g.len += +r.len || 0;
    if (normMg(r.mgmt) === MG_B && r.project) e.projects.add(r.project);
  });
  list.forEach((i) => {
    const reg = regLookup(i.route, i.office, kmVal(i));
    const e = get(i.office || "Chưa xác định", reg ? reg.route : i.route, reg ? reg.road : ""),
      g = e[grp(mgOf(i))];
    g.cases++;
    g.deaths += i.deaths;
    g.injured += i.injured;
    const li = LEVELS.indexOf(i.level);
    if (li >= 0) g.lv[li]++;
    if (new Date(i.datetime).getTime() >= t30) g.last30++;
    if (mgOf(i) === MG_B) {
      const p = projOf(i);
      if (p) e.projects.add(p);
    }
  });
  currentSpots().forEach((b) => {
    const i = b.items[0],
      reg = regLookup(i.route, i.office, kmVal(i));
    const e = get(i.office || "Chưa xác định", reg ? reg.route : i.route, reg ? reg.road : ""),
      g = e[grp(mgOf(i))];
    if (b.type === BD_LABEL) g.black++;
    else g.pot++;
  });
  const all = Object.values(rows);
  const add = (t, g) => {
    ["len", "segs", "cases", "deaths", "injured", "black", "pot", "last30"].forEach(
      (k) => (t[k] += g[k]),
    );
    g.lv.forEach((v, x) => (t.lv[x] += v));
  };
  const orderO = [...OFFICES];
  all.forEach((e) => {
    if (!orderO.includes(e.office)) orderO.push(e.office);
  });
  const offices = orderO
    .map((o) => {
      const rs = all.filter((e) => e.office === o);
      if (!rs.length) return null;
      const roadOrder = [];
      rs.forEach((e) => {
        if (!roadOrder.includes(e.road)) roadOrder.push(e.road);
      });
      const roads = roadOrder.map((rd) => {
        const rr = rs
          .filter((e) => e.road === rd)
          .sort(
            (a, b) =>
              b.D.cases + b.B.cases + b.U.cases - (a.D.cases + a.B.cases + a.U.cases) ||
              a.route.localeCompare(b.route, "vi"),
          );
        const t = { D: z(), B: z(), U: z() };
        rr.forEach((e) => {
          add(t.D, e.D);
          add(t.B, e.B);
          add(t.U, e.U);
        });
        return { road: rd, rows: rr, tot: t };
      });
      const t = { D: z(), B: z(), U: z() };
      roads.forEach((r) => {
        add(t.D, r.tot.D);
        add(t.B, r.tot.B);
        add(t.U, r.tot.U);
      });
      return { office: o, roads, tot: t };
    })
    .filter(Boolean);
  const grand = { D: z(), B: z(), U: z() };
  offices.forEach((o) => {
    add(grand.D, o.tot.D);
    add(grand.B, o.tot.B);
    add(grand.U, o.tot.U);
  });
  return { offices, grand, rows: all };
}
const sumG = (e) => ({
  cases: e.D.cases + e.B.cases + e.U.cases,
  deaths: e.D.deaths + e.B.deaths + e.U.deaths,
  injured: e.D.injured + e.B.injured + e.U.injured,
  black: e.D.black + e.B.black + e.U.black,
  pot: e.D.pot + e.B.pot + e.U.pot,
  last30: e.D.last30 + e.B.last30 + e.U.last30,
  len: e.D.len + e.B.len,
});

function routeDashData(list) {
  const D = routeDetail(list),
    flat = [];
  D.offices.forEach((o) =>
    o.roads.forEach((rd) =>
      rd.rows.forEach((e) =>
        flat.push({
          "Văn phòng QLĐB": o.office,
          "Tuyến (theo file)": rd.road,
          "Tên tuyến đường": e.route,
          "QLTT - Chiều dài (km)": +e.D.len.toFixed(3),
          "QLTT - Số vụ": e.D.cases,
          "QLTT - Chết": e.D.deaths,
          "QLTT - Thương": e.D.injured,
          "QLTT - Điểm hay xảy ra TNGT": e.D.black,
          "QLTT - Tiềm ẩn": e.D.pot,
          "BOT/DN dự án - Dự án": [...e.projects].join("; "),
          "BOT/DN dự án - Chiều dài (km)": +e.B.len.toFixed(3),
          "BOT/DN dự án - Số vụ": e.B.cases,
          "BOT/DN dự án - Chết": e.B.deaths,
          "BOT/DN dự án - Thương": e.B.injured,
          "BOT/DN dự án - Điểm hay xảy ra TNGT": e.B.black,
          "BOT/DN dự án - Tiềm ẩn": e.B.pot,
          "Chưa phân loại - Số vụ": e.U.cases,
          "Tổng số vụ": sumG(e).cases,
          "Tổng chết": sumG(e).deaths,
          "Tổng thương": sumG(e).injured,
        }),
      ),
    ),
  );
  return { flat, D };
}

function setRouteFilter(r) {
  F.route = r;
  refreshFilters();
}

function renderRouteDash(list) {
  const D = routeDetail(list);
  const showU = D.grand.U.cases > 0 || D.grand.U.black > 0 || D.grand.U.pot > 0,
    tot = sumG({ D: D.grand.D, B: D.grand.B, U: D.grand.U });
  const topN = D.rows
    .map((e) => ({ e, n: sumG(e).cases }))
    .filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n)
    .slice(0, 15);

  const chRoute = topN.length
    ? {
        type: "bar",
        data: {
          labels: topN.map((x) => x.e.route),
          datasets: [
            {
              label: "Quản lý trực tiếp",
              data: topN.map((x) => x.e.D.cases),
              backgroundColor: "#1e3a8a",
            },
            {
              label: "DN dự án / BOT",
              data: topN.map((x) => x.e.B.cases),
              backgroundColor: "#ea580c",
            },
            {
              label: "Chưa phân loại",
              data: topN.map((x) => x.e.U.cases),
              backgroundColor: "#94a3b8",
            },
          ],
        },
        options: {
          indexAxis: "y",
          maintainAspectRatio: false,
          plugins: {
            legend: {
              position: "bottom",
              labels: { boxWidth: 10, font: { size: 10 } },
            },
            title: {
              display: true,
              text: "Số vụ theo tuyến (tối đa 15 tuyến)",
              font: { size: 11 },
            },
          },
          scales: {
            x: {
              stacked: true,
              beginAtZero: true,
              ticks: { precision: 0 },
            },
            y: { stacked: true, ticks: { font: { size: 10 } } },
          },
        },
      }
    : null;
  routeSummaryView.publish({ D, showU, tot, topN, chRoute });
}

export { renderRouteDash, routeDashData, routeDetail, setRouteFilter, sumG };
