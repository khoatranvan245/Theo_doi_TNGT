import { createView } from "../core/view.js";
import { kmVal, reportLabelOf } from "../core/format.js";
import { mgOf, projOf, regLookup, routeInfo } from "../routes/lookup.js";
import { routeDetail } from "./routeSummary.js";
import { MG_B, MG_D } from "../core/constants.js";

export const panoramaView = createView();

/* ---- Toàn cảnh: tuyến chung, QL trực tiếp / BOT, theo tháng ---- */
const roadOf = (i) => {
  const r = regLookup(i.route, i.office, kmVal(i));
  if (r) return r.road || r.route;
  const m = String(i.route).match(/^(QL\.\d+[A-Z]?|CT\.[^-]+?)(?:\s*-|$)/);
  return m ? m[1].trim() : i.route;
};

function renderPanorama(list) {
  const z = () => ({ n: 0, d: 0, i: 0 });
  const DT = routeDetail(list),
    rmap = new Map();
  DT.rows.forEach((e) => rmap.set(e.office + "|" + e.route, e.road)); // cùng cách gom, cùng tên tuyến, cùng thứ tự với bảng A
  const comp = {};
  list.forEach((i) => {
    if (mgOf(i) !== MG_B) return;
    const ri = routeInfo(i),
      key = ri.office + "|" + (rmap.get(ri.office + "|" + ri.route) || ri.route),
      p = projOf(i) || "(chưa rõ)";
    const c = (comp[key] = comp[key] || {});
    c[p] = (c[p] || 0) + 1;
  });
  const to = (g) => ({ n: g.cases, d: g.deaths, i: g.injured }),
    rows = [];
  DT.offices.forEach((o) =>
    o.roads.forEach((rd) => {
      const D = to(rd.tot.D),
        B = to(rd.tot.B),
        U = to(rd.tot.U);
      rows.push({
        office: o.office,
        road: rd.road,
        T: { n: D.n + B.n + U.n, d: D.d + B.d + U.d, i: D.i + B.i + U.i },
        D,
        B,
        U,
        comp: comp[o.office + "|" + rd.road] || {},
      });
    }),
  );
  const sum = { T: z(), D: z(), B: z(), U: z() };
  rows.forEach((e) =>
    ["T", "D", "B", "U"].forEach((k) => {
      sum[k].n += e[k].n;
      sum[k].d += e[k].d;
      sum[k].i += e[k].i;
    }),
  );
  const showU = sum.U.n > 0,
    ncol = 13 + (showU ? 3 : 0);
  // theo kỳ báo cáo / tháng
  const per = {};
  list.forEach((i) => {
    const k = i.period || i.datetime.slice(0, 7) + "-01";
    const e = (per[k] = per[k] || {
      label: reportLabelOf(i),
      k,
      D: z(),
      B: z(),
      U: z(),
    });
    const mg = mgOf(i),
      g = mg === MG_B ? e.B : mg === MG_D ? e.D : e.U;
    g.n++;
    g.d += i.deaths;
    g.i += i.injured;
  });
  const pr = Object.values(per).sort((a, b) => a.k.localeCompare(b.k)),
    pU = pr.some((e) => e.U.n > 0);

  const chPeriod = pr.length
    ? {
        type: "bar",
        data: {
          labels: pr.map((e) => e.label),
          datasets: [
            {
              label: "QL quản lý trực tiếp",
              data: pr.map((e) => e.D.n),
              backgroundColor: "#1e3a8a",
            },
            {
              label: "BOT / DN dự án",
              data: pr.map((e) => e.B.n),
              backgroundColor: "#ea580c",
            },
          ].concat(
            pU
              ? [
                  {
                    label: "Chưa phân loại",
                    data: pr.map((e) => e.U.n),
                    backgroundColor: "#94a3b8",
                  },
                ]
              : [],
          ),
        },
        options: {
          maintainAspectRatio: false,
          plugins: {
            legend: {
              position: "bottom",
              labels: { boxWidth: 10, font: { size: 10 } },
            },
            title: {
              display: true,
              text: "Số vụ TNGT theo kỳ báo cáo",
              font: { size: 11 },
            },
          },
          scales: {
            x: { stacked: true },
            y: {
              stacked: true,
              beginAtZero: true,
              ticks: { precision: 0 },
            },
          },
        },
      }
    : null;
  panoramaView.publish({ rows, showU, ncol, sum, pr, pU, chPeriod });
}

export { renderPanorama };
